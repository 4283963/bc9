package model

import "time"

type Point3D struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
	Z float64 `json:"z"`
}

type RadarScan struct {
	CarID        string    `json:"carId"`
	Timestamp    int64     `json:"timestamp"`
	SeqNum       int64     `json:"seqNum"`
	CarPos       Point3D   `json:"carPos"`
	CarSpeed     float64   `json:"carSpeed"`
	MotorCurrent float64   `json:"motorCurrent"`
	Points       []Point3D `json:"points"`
}

type StuckAlert struct {
	CarID        string  `json:"carId"`
	Timestamp    int64   `json:"timestamp"`
	IsStuck      bool    `json:"isStuck"`
	Position     Point3D `json:"position"`
	MotorCurrent float64 `json:"motorCurrent"`
	StuckSeconds float64 `json:"stuckSeconds"`
}

type WebSocketMessage struct {
	Type string      `json:"type"`
	Data interface{} `json:"data"`
}

type Client struct {
	ID   string
	Send chan []byte
}

func NewRadarScan(carID string, carPos Point3D, speed float64, motorCurrent float64, points []Point3D) *RadarScan {
	return &RadarScan{
		CarID:        carID,
		Timestamp:    time.Now().UnixNano() / int64(time.Millisecond),
		CarPos:       carPos,
		CarSpeed:     speed,
		MotorCurrent: motorCurrent,
		Points:       points,
	}
}

func NewStuckAlert(carID string, isStuck bool, position Point3D, motorCurrent float64, stuckSeconds float64) *StuckAlert {
	return &StuckAlert{
		CarID:        carID,
		Timestamp:    time.Now().UnixNano() / int64(time.Millisecond),
		IsStuck:      isStuck,
		Position:     position,
		MotorCurrent: motorCurrent,
		StuckSeconds: stuckSeconds,
	}
}
