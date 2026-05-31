package service

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
	"radar-gateway/internal/model"
)

type RedisService struct {
	client *redis.Client
	ctx    context.Context
}

func NewRedisService(addr string) (*RedisService, error) {
	client := redis.NewClient(&redis.Options{
		Addr: addr,
	})

	ctx := context.Background()
	if err := client.Ping(ctx).Err(); err != nil {
		return nil, fmt.Errorf("failed to connect to redis: %w", err)
	}

	return &RedisService{
		client: client,
		ctx:    ctx,
	}, nil
}

func (s *RedisService) SaveScan(scan *model.RadarScan) error {
	data, err := json.Marshal(scan)
	if err != nil {
		return fmt.Errorf("failed to marshal scan: %w", err)
	}

	key := fmt.Sprintf("radar:scan:%s:%d", scan.CarID, scan.Timestamp)
	if err := s.client.Set(s.ctx, key, data, 24*time.Hour).Err(); err != nil {
		return fmt.Errorf("failed to save scan: %w", err)
	}

	listKey := fmt.Sprintf("radar:scans:%s", scan.CarID)
	if err := s.client.LPush(s.ctx, listKey, key).Err(); err != nil {
		return fmt.Errorf("failed to push to list: %w", err)
	}
	s.client.LTrim(s.ctx, listKey, 0, 9999)

	return nil
}

func (s *RedisService) GetRecentScans(carID string, limit int64) ([]*model.RadarScan, error) {
	listKey := fmt.Sprintf("radar:scans:%s", carID)
	keys, err := s.client.LRange(s.ctx, listKey, 0, limit-1).Result()
	if err != nil {
		return nil, fmt.Errorf("failed to get scan keys: %w", err)
	}

	scans := make([]*model.RadarScan, 0, len(keys))
	for _, key := range keys {
		data, err := s.client.Get(s.ctx, key).Result()
		if err != nil {
			continue
		}

		var scan model.RadarScan
		if err := json.Unmarshal([]byte(data), &scan); err != nil {
			continue
		}
		scans = append(scans, &scan)
	}

	return scans, nil
}

func (s *RedisService) Close() error {
	return s.client.Close()
}
