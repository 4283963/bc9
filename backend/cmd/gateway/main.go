package main

import (
	"log"
	"os"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"radar-gateway/internal/handler"
	"radar-gateway/internal/service"
)

func main() {
	_ = godotenv.Load()

	redisAddr := getEnv("REDIS_ADDR", "localhost:6379")
	serverPort := getEnv("SERVER_PORT", "8080")

	redisService, err := service.NewRedisService(redisAddr)
	if err != nil {
		log.Fatalf("Failed to initialize Redis service: %v", err)
	}
	defer redisService.Close()
	log.Println("Connected to Redis successfully")

	wsHub := service.NewWebSocketHub()
	log.Println("WebSocket hub started")

	radarHandler := handler.NewRadarHandler(redisService, wsHub)

	r := gin.Default()

	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"*"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
	}))

	api := r.Group("/api")
	{
		api.POST("/scan", radarHandler.ReceiveScan)
		api.GET("/scans/:carId", radarHandler.GetRecentScans)
		api.GET("/health", radarHandler.Health)
	}

	r.GET("/ws", radarHandler.WebSocket)

	log.Printf("Server starting on port %s", serverPort)
	log.Printf("POST /api/scan - receive radar data from car")
	log.Printf("GET  /api/scans/:carId - get recent scan history")
	log.Printf("GET  /ws - WebSocket endpoint for real-time data")
	log.Printf("GET  /api/health - health check")

	if err := r.Run(":" + serverPort); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}

func getEnv(key, defaultValue string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultValue
}
