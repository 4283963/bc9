# 防空洞激光雷达3D扫描系统

一个用于老旧地下防空洞探索的激光雷达遥控无人小车项目，包含实时3D可视化大屏、数据网关和缓存层。

## 系统架构

```
┌─────────────────┐    HTTP/JSON    ┌─────────────────┐    WebSocket    ┌─────────────────┐
│  雷达小车/模拟器 │ ──────────────▶│   Go 数据网关    │ ──────────────▶│ React 3D 大屏   │
└─────────────────┘                 └─────────────────┘                 └─────────────────┘
                                            │
                                            ▼
                                    ┌─────────────────┐
                                    │   Redis 缓存    │
                                    └─────────────────┘
```

## 技术栈

- **前端**: React 18 + TypeScript + Three.js + Zustand
- **后端**: Go 1.21 + Gin + Gorilla WebSocket + go-redis
- **缓存**: Redis 7
- **部署**: Docker + Docker Compose

## 数据格式

小车每隔500ms发送一次雷达扫描数据：

```json
{
  "carId": "radar-car-001",
  "timestamp": 1704067200000,
  "carPos": { "x": 0.0, "y": 0.0, "z": 0.0 },
  "carSpeed": 1.5,
  "points": [
    { "x": 2.1, "y": 1.2, "z": 3.4 },
    { "x": -2.3, "y": 0.8, "z": 4.1 }
  ]
}
```

## 快速开始

### 方式一：Docker Compose（推荐）

```bash
# 1. 启动 Redis 和 Go 网关
docker-compose up -d

# 2. 安装前端依赖
cd frontend
npm install

# 3. 启动前端开发服务器
npm run dev

# 4. 启动模拟器（新终端）
cd simulator
pip install -r requirements.txt
python simulator.py --duration 120 --speed 1.5
```

### 方式二：本地开发

```bash
# 1. 启动 Redis
docker run -d -p 6379:6379 redis:7-alpine

# 2. 启动 Go 网关
cd backend
go mod tidy
go run ./cmd/gateway

# 3. 启动前端
cd frontend
npm install
npm run dev

# 4. 启动模拟器
cd simulator
pip install -r requirements.txt
python simulator.py
```

## API 接口

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/scan` | 接收小车雷达数据 |
| GET | `/api/scans/:carId` | 获取最近扫描历史 |
| GET | `/api/health` | 健康检查 |
| GET | `/ws` | WebSocket 实时数据推送 |

## 项目结构

```
.
├── backend/                    # Go 数据网关
│   ├── cmd/gateway/           # 程序入口
│   ├── internal/
│   │   ├── handler/           # HTTP/WebSocket 处理器
│   │   ├── model/             # 数据模型
│   │   └── service/           # 业务逻辑（Redis、WebSocket Hub）
│   ├── Dockerfile
│   └── go.mod
├── frontend/                   # React 3D 可视化大屏
│   ├── src/
│   │   ├── components/        # UI 组件
│   │   │   ├── RadarScene.tsx # Three.js 3D 场景
│   │   │   └── HUD.tsx        # 信息面板
│   │   ├── hooks/
│   │   │   └── useWebSocket.ts # WebSocket 连接
│   │   ├── store/
│   │   │   └── radarStore.ts  # Zustand 状态管理
│   │   └── types/             # TypeScript 类型
│   └── package.json
├── simulator/                  # 小车数据模拟器
│   ├── simulator.py
│   └── requirements.txt
├── docker-compose.yml
└── README.md
```

## 功能特性

### 3D 可视化大屏
- 实时渲染激光雷达点云，根据距离自动着色（近绿远红）
- 小车模型实时跟随移动和旋转
- 可交互 3D 视角（旋转、缩放、平移）
- 实时显示车速、位置、扫描次数、点云数量、行驶距离
- 连接状态指示器，自动重连

### Go 数据网关
- 高并发 HTTP 接口接收小车数据
- Redis 持久化缓存扫描历史（保留24小时）
- WebSocket 实时广播给所有连接的前端
- 支持多客户端同时连接
- CORS 跨域支持

### 数据模拟器
- 模拟弯曲防空洞隧道环境
- 可配置速度、隧道弯曲度、运行时长
- 每帧36个扫描点，500ms间隔
- 随机噪声模拟真实雷达特性

## 使用说明

1. **启动系统**：按照上面的快速开始步骤启动所有服务
2. **打开浏览器**：访问 `http://localhost:3000` 查看3D大屏
3. **启动模拟**：运行模拟器开始发送数据
4. **交互操作**：
   - 鼠标左键：旋转视角
   - 滚轮：缩放
   - 右键：平移

## 性能优化

- 点云使用 `BufferGeometry` 批量更新，最多保留5000个点
- WebSocket 消息按批次处理，避免频繁重绘
- Three.js 启用 `pixelRatio` 限制，避免高DPI屏幕性能问题
- Redis 使用 LPUSH + LTRIM 控制列表长度

## 生产部署建议

1. **网关扩展**：使用 Nginx 负载均衡多个 Go 网关实例
2. **Redis**：使用 Redis Cluster 或 Sentinel 保证高可用
3. **前端**：构建静态资源部署到 CDN
4. **安全**：添加 API 认证、WebSocket 鉴权
5. **监控**：接入 Prometheus + Grafana 监控系统状态

## 故障排查

- **WebSocket 连接失败**：检查网关是否启动，端口8080是否被占用
- **点云不显示**：检查模拟器是否运行，控制台是否有报错
- **Redis 连接失败**：确认 Redis 容器是否正常运行，端口6379是否通畅

## 许可证

MIT License
