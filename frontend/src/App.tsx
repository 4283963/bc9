import { RadarScene } from './components/RadarScene'
import { HUD } from './components/HUD'
import { useWebSocket } from './hooks/useWebSocket'

function App() {
  useWebSocket()

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <RadarScene />
      <HUD />
    </div>
  )
}

export default App
