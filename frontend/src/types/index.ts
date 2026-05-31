export interface Point3D {
  x: number
  y: number
  z: number
}

export interface RadarScan {
  carId: string
  timestamp: number
  seqNum: number
  carPos: Point3D
  carSpeed: number
  motorCurrent: number
  points: Point3D[]
}

export interface StuckAlert {
  carId: string
  timestamp: number
  isStuck: boolean
  position: Point3D
  motorCurrent: number
  stuckSeconds: number
}

export type WebSocketDataType = RadarScan | StuckAlert

export interface WebSocketMessage {
  type: string
  data: WebSocketDataType
}

export interface ColoredPoint extends Point3D {
  color: string
  timestamp: number
}

export interface StuckState {
  isStuck: boolean
  stuckCarId: string | null
  stuckPosition: Point3D | null
  stuckSeconds: number
  motorCurrent: number
  stuckTimestamp: number
}

export interface RadarState {
  carPosition: Point3D
  targetPosition: Point3D
  carSpeed: number
  carRotation: number
  targetRotation: number
  points: ColoredPoint[]
  scanCount: number
  lastUpdate: number
  lastSeqNum: number
  isConnected: boolean
  totalDistance: number
  motorCurrent: number
  stuck: StuckState
  processScan: (scan: RadarScan) => void
  processStuckAlert: (alert: StuckAlert) => void
  setConnected: (connected: boolean) => void
  tickInterpolation: () => void
  clearPoints: () => void
}
