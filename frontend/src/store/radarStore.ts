import { create } from 'zustand'
import { Point3D, ColoredPoint, RadarState, RadarScan, StuckAlert } from '../types'

const hslToRgb = (h: number, s: number, l: number): string => {
  let r, g, b

  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1 / 3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1 / 3)
  }

  return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`
}

const getColorByDistance = (distance: number, maxDist: number = 20): string => {
  const normalized = Math.min(distance / maxDist, 1)
  const hue = (1 - normalized) * 0.7
  return hslToRgb(hue, 0.8, 0.5 + normalized * 0.3)
}

const calculateDistance = (p1: Point3D, p2: Point3D): number => {
  return Math.sqrt(
    Math.pow(p2.x - p1.x, 2) +
    Math.pow(p2.y - p1.y, 2) +
    Math.pow(p2.z - p1.z, 2)
  )
}

const lerp = (a: number, b: number, t: number): number => {
  return a + (b - a) * t
}

const lerpPoint3D = (a: Point3D, b: Point3D, t: number): Point3D => {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t)
  }
}

const clampPosition = (current: Point3D, target: Point3D, maxDelta: number): Point3D => {
  const dist = calculateDistance(current, target)
  if (dist <= maxDelta) {
    return target
  }
  const ratio = maxDelta / dist
  return {
    x: current.x + (target.x - current.x) * ratio,
    y: current.y + (target.y - current.y) * ratio,
    z: current.z + (target.z - current.z) * ratio
  }
}

const MAX_POSITION_DELTA = 2.0
const LERP_FACTOR = 0.15

const initialStuckState = {
  isStuck: false,
  stuckCarId: null,
  stuckPosition: null,
  stuckSeconds: 0,
  motorCurrent: 0,
  stuckTimestamp: 0
}

export const useRadarStore = create<RadarState>((set, get) => ({
  carPosition: { x: 0, y: 0, z: 0 },
  targetPosition: { x: 0, y: 0, z: 0 },
  carSpeed: 0,
  carRotation: 0,
  targetRotation: 0,
  points: [] as ColoredPoint[],
  scanCount: 0,
  lastUpdate: 0,
  lastSeqNum: 0,
  isConnected: false,
  totalDistance: 0,
  motorCurrent: 0,
  stuck: initialStuckState,

  processScan: (scan: RadarScan) => {
    const state = get()

    if (scan.seqNum <= state.lastSeqNum) {
      return
    }

    if (scan.timestamp <= state.lastUpdate && state.lastUpdate > 0) {
      return
    }

    const currentPos = state.carPosition
    const newPos = scan.carPos
    const dist = calculateDistance(currentPos, newPos)

    let clampedTarget: Point3D
    if (dist > MAX_POSITION_DELTA) {
      clampedTarget = clampPosition(currentPos, newPos, MAX_POSITION_DELTA)
    } else {
      clampedTarget = newPos
    }

    const dx = clampedTarget.x - currentPos.x
    const dz = clampedTarget.z - currentPos.z
    let newRotation = state.carRotation
    if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
      newRotation = Math.atan2(dx, dz)
    }

    const carPos = clampedTarget
    const colored: ColoredPoint[] = scan.points.map(p => {
      const dist = calculateDistance(carPos, p)
      return {
        ...p,
        color: getColorByDistance(dist),
        timestamp: scan.timestamp
      }
    })

    const actualDist = calculateDistance(currentPos, clampedTarget)

    set({
      targetPosition: clampedTarget,
      carPosition: clampedTarget,
      targetRotation: newRotation,
      carRotation: newRotation,
      carSpeed: scan.carSpeed,
      motorCurrent: scan.motorCurrent,
      points: [...state.points.slice(-5000), ...colored],
      scanCount: state.scanCount + 1,
      lastUpdate: scan.timestamp,
      lastSeqNum: scan.seqNum,
      totalDistance: state.totalDistance + (actualDist > 0.001 ? actualDist : 0)
    })
  },

  processStuckAlert: (alert: StuckAlert) => {
    if (alert.isStuck) {
      console.warn('⚠️ 小车卡死告警:', alert)
      set({
        stuck: {
          isStuck: true,
          stuckCarId: alert.carId,
          stuckPosition: alert.position,
          stuckSeconds: alert.stuckSeconds,
          motorCurrent: alert.motorCurrent,
          stuckTimestamp: alert.timestamp
        }
      })
    } else {
      console.log('✅ 小车已脱困:', alert)
      set({
        stuck: initialStuckState
      })
    }
  },

  setConnected: (connected: boolean) => set({ isConnected: connected }),

  tickInterpolation: () => {
    const state = get()
    const current = state.carPosition
    const target = state.targetPosition

    if (calculateDistance(current, target) < 0.001) {
      return
    }

    const newPos = lerpPoint3D(current, target, LERP_FACTOR)

    const dx = target.x - current.x
    const dz = target.z - current.z
    let newRotation = state.carRotation
    if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
      newRotation = Math.atan2(dx, dz)
    }

    set({
      carPosition: newPos,
      carRotation: newRotation
    })
  },

  clearPoints: () => set({
    points: [],
    scanCount: 0,
    totalDistance: 0,
    lastSeqNum: 0,
    stuck: initialStuckState
  })
}))
