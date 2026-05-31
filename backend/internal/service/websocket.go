package service

import (
	"encoding/json"
	"log"
	"math"
	"sort"
	"sync"
	"sync/atomic"

	"github.com/gorilla/websocket"
	"radar-gateway/internal/model"
)

type sequencedMessage struct {
	seqNum int64
	data   []byte
}

type carState struct {
	lastPos           model.Point3D
	lastMoveTimestamp int64
	lastCurrent       float64
	isStuck           bool
	stuckStartTs      int64
}

type WebSocketHub struct {
	clients       map[string]*model.Client
	broadcast     chan []byte
	register      chan *model.Client
	unregister    chan *model.Client
	mu            sync.RWMutex
	globalSeqNum  int64
	pendingMu     sync.Mutex
	pendingBuffer []*sequencedMessage
	lastSentSeq   int64
	flushSignal   chan struct{}

	carStates   map[string]*carState
	carStateMu  sync.RWMutex
	stuckCheckC chan *model.RadarScan
}

const (
	maxPendingBuffer    = 64
	flushInterval       = 50
	positionDelta       = 0.05
	stuckThresholdSec   = 10.0
	currentThreshold    = 3.0
	currentThresholdMin = 1.5
)

func NewWebSocketHub() *WebSocketHub {
	hub := &WebSocketHub{
		clients:       make(map[string]*model.Client),
		broadcast:     make(chan []byte, 256),
		register:      make(chan *model.Client),
		unregister:    make(chan *model.Client),
		pendingBuffer: make([]*sequencedMessage, 0, maxPendingBuffer),
		lastSentSeq:   0,
		flushSignal:   make(chan struct{}, 1),
		carStates:     make(map[string]*carState),
		stuckCheckC:   make(chan *model.RadarScan, 100),
	}
	go hub.run()
	go hub.flushLoop()
	go hub.stuckDetector()
	return hub
}

func (h *WebSocketHub) flushLoop() {
	for range h.flushSignal {
		h.flushPending()
	}
}

func (h *WebSocketHub) flushPending() {
	h.pendingMu.Lock()
	if len(h.pendingBuffer) == 0 {
		h.pendingMu.Unlock()
		return
	}

	sort.Slice(h.pendingBuffer, func(i, j int) bool {
		return h.pendingBuffer[i].seqNum < h.pendingBuffer[j].seqNum
	})

	var toSend []*sequencedMessage
	for _, msg := range h.pendingBuffer {
		if msg.seqNum > h.lastSentSeq {
			toSend = append(toSend, msg)
			h.lastSentSeq = msg.seqNum
		}
	}
	h.pendingBuffer = h.pendingBuffer[:0]
	h.pendingMu.Unlock()

	for _, msg := range toSend {
		h.mu.RLock()
		for _, client := range h.clients {
			select {
			case client.Send <- msg.data:
			default:
				close(client.Send)
				delete(h.clients, client.ID)
			}
		}
		h.mu.RUnlock()
	}
}

func (h *WebSocketHub) broadcastRaw(data []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	for _, client := range h.clients {
		select {
		case client.Send <- data:
		default:
			close(client.Send)
			delete(h.clients, client.ID)
		}
	}
}

func (h *WebSocketHub) stuckDetector() {
	for scan := range h.stuckCheckC {
		h.checkStuck(scan)
	}
}

func (h *WebSocketHub) checkStuck(scan *model.RadarScan) {
	h.carStateMu.Lock()
	state, exists := h.carStates[scan.CarID]
	if !exists {
		state = &carState{
			lastPos:           scan.CarPos,
			lastMoveTimestamp: scan.Timestamp,
			lastCurrent:       scan.MotorCurrent,
			isStuck:           false,
			stuckStartTs:      0,
		}
		h.carStates[scan.CarID] = state
		h.carStateMu.Unlock()
		return
	}

	delta := math.Abs(scan.CarPos.X-state.lastPos.X) +
		math.Abs(scan.CarPos.Y-state.lastPos.Y) +
		math.Abs(scan.CarPos.Z-state.lastPos.Z)

	now := scan.Timestamp
	highCurrent := scan.MotorCurrent >= currentThreshold

	if delta > positionDelta {
		state.lastPos = scan.CarPos
		state.lastMoveTimestamp = now
		state.lastCurrent = scan.MotorCurrent

		if state.isStuck {
			state.isStuck = false
			state.stuckStartTs = 0
			h.carStateMu.Unlock()

			alert := model.NewStuckAlert(scan.CarID, false, scan.CarPos, scan.MotorCurrent, 0)
			h.broadcastAlert(alert)
			log.Printf("✅ 小车 %s 已脱困", scan.CarID)
			return
		}
		h.carStateMu.Unlock()
		return
	}

	state.lastCurrent = scan.MotorCurrent

	if !state.isStuck && highCurrent {
		if state.stuckStartTs == 0 {
			state.stuckStartTs = now
			h.carStateMu.Unlock()
			return
		}

		stuckMs := now - state.stuckStartTs
		stuckSec := float64(stuckMs) / 1000.0

		if stuckSec >= stuckThresholdSec {
			state.isStuck = true
			h.carStateMu.Unlock()

			alert := model.NewStuckAlert(scan.CarID, true, scan.CarPos, scan.MotorCurrent, stuckSec)
			h.broadcastAlert(alert)
			log.Printf("⚠️  小车 %s 疑似被卡住！位置没变%.1f秒，电流:%.2fA", scan.CarID, stuckSec, scan.MotorCurrent)
			return
		}
	} else if !highCurrent {
		state.stuckStartTs = 0
	}

	h.carStateMu.Unlock()
}

func (h *WebSocketHub) broadcastAlert(alert *model.StuckAlert) {
	msg := model.WebSocketMessage{
		Type: "stuck_alert",
		Data: alert,
	}
	data, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Failed to marshal alert: %v", err)
		return
	}
	h.broadcastRaw(data)
}

func (h *WebSocketHub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client.ID] = client
			h.mu.Unlock()
			log.Printf("Client connected: %s, total: %d", client.ID, len(h.clients))

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client.ID]; ok {
				delete(h.clients, client.ID)
				close(client.Send)
				log.Printf("Client disconnected: %s, total: %d", client.ID, len(h.clients))
			}
			h.mu.Unlock()

		case message := <-h.broadcast:
			h.broadcastRaw(message)
		}
	}
}

func (h *WebSocketHub) BroadcastScan(scan *model.RadarScan) error {
	seq := atomic.AddInt64(&h.globalSeqNum, 1)
	scan.SeqNum = seq

	select {
	case h.stuckCheckC <- scan:
	default:
	}

	msg := model.WebSocketMessage{
		Type: "scan",
		Data: scan,
	}

	data, err := json.Marshal(msg)
	if err != nil {
		return err
	}

	h.pendingMu.Lock()
	h.pendingBuffer = append(h.pendingBuffer, &sequencedMessage{
		seqNum: seq,
		data:   data,
	})
	shouldFlush := len(h.pendingBuffer) >= maxPendingBuffer
	h.pendingMu.Unlock()

	if shouldFlush {
		h.flushPending()
	} else {
		select {
		case h.flushSignal <- struct{}{}:
		default:
		}
	}

	return nil
}

func (h *WebSocketHub) RegisterClient(client *model.Client) {
	h.register <- client
}

func (h *WebSocketHub) UnregisterClient(client *model.Client) {
	h.unregister <- client
}

func (h *WebSocketHub) HandleClient(conn *websocket.Conn, clientID string) {
	client := &model.Client{
		ID:   clientID,
		Send: make(chan []byte, 256),
	}

	h.RegisterClient(client)
	defer h.UnregisterClient(client)

	go h.writePump(conn, client)
	h.readPump(conn, client)
}

func (h *WebSocketHub) readPump(conn *websocket.Conn, client *model.Client) {
	defer conn.Close()

	for {
		_, _, err := conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}
	}
}

func (h *WebSocketHub) writePump(conn *websocket.Conn, client *model.Client) {
	defer conn.Close()

	for message := range client.Send {
		if err := conn.WriteMessage(websocket.TextMessage, message); err != nil {
			log.Printf("WebSocket write error: %v", err)
			return
		}
	}
}
