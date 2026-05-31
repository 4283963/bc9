import { useRadarStore } from '../store/radarStore'

export const HUD = () => {
  const {
    carPosition,
    carSpeed,
    scanCount,
    points,
    isConnected,
    totalDistance,
    motorCurrent,
    stuck
  } = useRadarStore()

  const formatNumber = (n: number, digits: number = 2) => n.toFixed(digits)

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
        pointerEvents: 'none'
      }}
    >
      {stuck.isStuck && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            background: 'linear-gradient(180deg, rgba(255,0,0,0.3) 0%, transparent 100%)',
            padding: '10px',
            textAlign: 'center',
            animation: 'stuckHeaderBlink 0.3s ease-in-out infinite alternate',
            zIndex: 20
          }}
        >
          <div
            style={{
              display: 'inline-block',
              background: 'linear-gradient(90deg, #ff0000, #cc0000, #ff0000)',
              backgroundSize: '200% 100%',
              color: '#fff',
              padding: '8px 40px',
              borderRadius: '0 0 10px 10px',
              fontSize: '18px',
              fontWeight: 'bold',
              boxShadow: '0 0 30px rgba(255,0,0,0.6)',
              animation: 'shimmer 2s linear infinite'
            }}
          >
            🚨 设备卡死！位置已锁定，请立即救援 🚨
          </div>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          padding: '20px',
          gap: '20px',
          marginTop: stuck.isStuck ? '50px' : '0'
        }}
      >
        <div
          style={{
            background: stuck.isStuck
              ? 'rgba(50, 10, 10, 0.9)'
              : 'rgba(10, 10, 20, 0.85)',
            backdropFilter: 'blur(10px)',
            border: stuck.isStuck
              ? '2px solid rgba(255, 0, 0, 0.8)'
              : '1px solid rgba(0, 255, 136, 0.3)',
            borderRadius: '12px',
            padding: '16px 20px',
            minWidth: '280px',
            boxShadow: stuck.isStuck
              ? '0 0 40px rgba(255, 0, 0, 0.4)'
              : 'none',
            transition: 'all 0.3s ease'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '12px'
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                background: isConnected ? '#00ff88' : '#ff4757',
                boxShadow: isConnected
                  ? '0 0 10px #00ff88, 0 0 20px #00ff88'
                  : '0 0 10px #ff4757',
                animation: isConnected ? 'pulse 2s infinite' : 'none'
              }}
            />
            <span
              style={{
                fontSize: '14px',
                fontWeight: '600',
                color: isConnected ? '#00ff88' : '#ff4757',
                letterSpacing: '1px'
              }}
            >
              {isConnected ? '连接中' : '断开连接'}
            </span>
          </div>

          <div
            style={{
              fontSize: '12px',
              color: '#8892b0',
              marginBottom: '8px',
              textTransform: 'uppercase',
              letterSpacing: '1px'
            }}
          >
            小车位置
          </div>
          <div
            style={{
              display: 'flex',
              gap: '20px',
              fontFamily: 'monospace',
              fontSize: '18px',
              color: '#e6f1ff'
            }}
          >
            <div>
              <span style={{ color: '#ff6b6b' }}>X</span>{' '}
              {formatNumber(carPosition.x)}
            </div>
            <div>
              <span style={{ color: '#4ecdc4' }}>Y</span>{' '}
              {formatNumber(carPosition.y)}
            </div>
            <div>
              <span style={{ color: '#ffe66d' }}>Z</span>{' '}
              {formatNumber(carPosition.z)}
            </div>
          </div>
        </div>

        <div
          style={{
            background: stuck.isStuck
              ? 'rgba(50, 10, 10, 0.9)'
              : 'rgba(10, 10, 20, 0.85)',
            backdropFilter: 'blur(10px)',
            border: stuck.isStuck
              ? '2px solid rgba(255, 0, 0, 0.8)'
              : '1px solid rgba(0, 255, 136, 0.3)',
            borderRadius: '12px',
            padding: '16px 20px',
            textAlign: 'center',
            minWidth: '200px',
            boxShadow: stuck.isStuck
              ? '0 0 40px rgba(255, 0, 0, 0.4)'
              : 'none',
            transition: 'all 0.3s ease'
          }}
        >
          <div
            style={{
              fontSize: '12px',
              color: '#8892b0',
              marginBottom: '8px',
              textTransform: 'uppercase',
              letterSpacing: '1px'
            }}
          >
            当前车速
          </div>
          <div
            style={{
              fontSize: '42px',
              fontWeight: 'bold',
              color: stuck.isStuck ? '#ff0000' : '#00ff88',
              fontFamily: 'monospace',
              textShadow: stuck.isStuck
                ? '0 0 20px rgba(255, 0, 0, 0.8)'
                : '0 0 20px rgba(0, 255, 136, 0.5)',
              transition: 'all 0.3s ease'
            }}
          >
            {formatNumber(carSpeed * 3.6, 1)}
          </div>
          <div style={{ fontSize: '14px', color: '#8892b0' }}>km/h</div>

          <div
            style={{
              marginTop: '12px',
              paddingTop: '12px',
              borderTop: '1px solid rgba(255,255,255,0.1)'
            }}
          >
            <div
              style={{
                fontSize: '11px',
                color: '#8892b0',
                marginBottom: '4px',
                textTransform: 'uppercase',
                letterSpacing: '1px'
              }}
            >
              电机电流
            </div>
            <div
              style={{
                fontSize: '24px',
                fontWeight: 'bold',
                fontFamily: 'monospace',
                color: motorCurrent > 3.0
                  ? '#ff0000'
                  : motorCurrent > 1.5
                  ? '#ffa500'
                  : '#00ff88',
                textShadow: motorCurrent > 3.0
                  ? '0 0 15px rgba(255, 0, 0, 0.8)'
                  : 'none'
              }}
            >
              {formatNumber(motorCurrent, 2)} <span style={{ fontSize: '14px' }}>A</span>
            </div>
          </div>
        </div>

        <div
          style={{
            background: stuck.isStuck
              ? 'rgba(50, 10, 10, 0.9)'
              : 'rgba(10, 10, 20, 0.85)',
            backdropFilter: 'blur(10px)',
            border: stuck.isStuck
              ? '2px solid rgba(255, 0, 0, 0.8)'
              : '1px solid rgba(0, 255, 136, 0.3)',
            borderRadius: '12px',
            padding: '16px 20px',
            minWidth: '220px',
            boxShadow: stuck.isStuck
              ? '0 0 40px rgba(255, 0, 0, 0.4)'
              : 'none',
            transition: 'all 0.3s ease'
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px',
              paddingBottom: '12px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
            }}
          >
            <span style={{ fontSize: '13px', color: '#8892b0' }}>扫描次数</span>
            <span
              style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#00d4ff',
                fontFamily: 'monospace'
              }}
            >
              {scanCount.toLocaleString()}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px',
              paddingBottom: '12px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
            }}
          >
            <span style={{ fontSize: '13px', color: '#8892b0' }}>点云数量</span>
            <span
              style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#ff6b9d',
                fontFamily: 'monospace'
              }}
            >
              {points.length.toLocaleString()}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <span style={{ fontSize: '13px', color: '#8892b0' }}>行驶距离</span>
            <span
              style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#ffd93d',
                fontFamily: 'monospace'
              }}
            >
              {formatNumber(totalDistance, 2)}m
            </span>
          </div>

          {stuck.isStuck && (
            <div
              style={{
                marginTop: '12px',
                paddingTop: '12px',
                borderTop: '1px solid rgba(255, 0, 0, 0.3)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <span style={{ fontSize: '13px', color: '#ff6666' }}>卡死时长</span>
                <span
                  style={{
                    fontSize: '24px',
                    fontWeight: 'bold',
                    color: '#ff0000',
                    fontFamily: 'monospace',
                    animation: 'blink 0.5s infinite'
                  }}
                >
                  {formatNumber(stuck.stuckSeconds, 1)}s
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          position: 'fixed',
          bottom: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(10, 10, 20, 0.85)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(0, 255, 136, 0.3)',
          borderRadius: '8px',
          padding: '10px 20px',
          fontSize: '12px',
          color: '#8892b0',
          pointerEvents: 'none'
        }}
      >
        <span style={{ color: '#00ff88' }}>●</span> 鼠标左键旋转视角 | 滚轮缩放 | 右键平移
        {stuck.isStuck && (
          <span style={{ color: '#ff0000', marginLeft: '20px' }}>
            ⚠️ 相机已自动锁定到故障车辆
          </span>
        )}
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes stuckHeaderBlink {
          0% { opacity: 0.8; }
          100% { opacity: 1; }
        }
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </div>
  )
}
