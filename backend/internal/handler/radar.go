package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"radar-gateway/internal/model"
	"radar-gateway/internal/service"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type RadarHandler struct {
	redisService *service.RedisService
	wsHub        *service.WebSocketHub
}

func NewRadarHandler(redisService *service.RedisService, wsHub *service.WebSocketHub) *RadarHandler {
	return &RadarHandler{
		redisService: redisService,
		wsHub:        wsHub,
	}
}

func (h *RadarHandler) ReceiveScan(c *gin.Context) {
	var scan model.RadarScan
	if err := c.ShouldBindJSON(&scan); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body: " + err.Error()})
		return
	}

	if scan.CarID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "carId is required"})
		return
	}

	if err := h.redisService.SaveScan(&scan); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save scan: " + err.Error()})
		return
	}

	if err := h.wsHub.BroadcastScan(&scan); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to broadcast scan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":    "success",
		"timestamp": scan.Timestamp,
		"seqNum":    scan.SeqNum,
		"points":    len(scan.Points),
	})
}

func (h *RadarHandler) GetRecentScans(c *gin.Context) {
	carID := c.Param("carId")
	if carID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "carId is required"})
		return
	}

	scans, err := h.redisService.GetRecentScans(carID, 100)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get scans: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"carId": carID,
		"count": len(scans),
		"scans": scans,
	})
}

func (h *RadarHandler) WebSocket(c *gin.Context) {
	clientID := c.Query("clientId")
	if clientID == "" {
		clientID = c.GetHeader("X-Client-Id")
	}
	if clientID == "" {
		clientID = "client-" + c.ClientIP()
	}

	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to upgrade connection: " + err.Error()})
		return
	}

	h.wsHub.HandleClient(conn, clientID)
}

func (h *RadarHandler) Health(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status":  "ok",
		"service": "radar-gateway",
	})
}
