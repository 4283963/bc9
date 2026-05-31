import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { useRadarStore } from '../store/radarStore'

const MAX_POINTS = 5000
const POSITION_LERP_SPEED = 0.12
const ROTATION_LERP_SPEED = 0.12
const CAMERA_ZOOM_LERP = 0.05

export const RadarScene = () => {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const carGroupRef = useRef<THREE.Group | null>(null)
  const pointsMeshRef = useRef<THREE.Points | null>(null)
  const carMaterialsRef = useRef<THREE.MeshPhongMaterial[]>([])
  const animationIdRef = useRef<number>(0)
  const lastUpdateRef = useRef(0)
  const stuckCameraPosRef = useRef<{ x: number; y: number; z: number } | null>(null)

  const [showStuckLabel, setShowStuckLabel] = useState(false)
  const [stuckLabelPos, setStuckLabelPos] = useState({ x: 0, y: 0 })

  const { carPosition, carRotation, points, lastUpdate, targetPosition, targetRotation, stuck } = useRadarStore()

  useEffect(() => {
    if (!containerRef.current) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0a0a0f)
    scene.fog = new THREE.Fog(0x0a0a0f, 30, 100)
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    )
    camera.position.set(8, 10, 8)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    containerRef.current.appendChild(renderer.domElement)
    rendererRef.current = renderer

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.minDistance = 1
    controls.maxDistance = 80
    controls.maxPolarAngle = Math.PI / 2.1
    controlsRef.current = controls

    const ambientLight = new THREE.AmbientLight(0x404050, 0.6)
    scene.add(ambientLight)

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1)
    directionalLight.position.set(10, 20, 10)
    directionalLight.castShadow = true
    directionalLight.shadow.mapSize.width = 2048
    directionalLight.shadow.mapSize.height = 2048
    scene.add(directionalLight)

    const pointLight1 = new THREE.PointLight(0x00ffff, 0.5, 30)
    pointLight1.position.set(5, 5, 5)
    scene.add(pointLight1)

    const pointLight2 = new THREE.PointLight(0xff00ff, 0.5, 30)
    pointLight2.position.set(-5, 5, -5)
    scene.add(pointLight2)

    const alertLight = new THREE.PointLight(0xff0000, 0, 15)
    alertLight.position.set(0, 3, 0)
    alertLight.name = 'alertLight'
    scene.add(alertLight)

    const gridHelper = new THREE.GridHelper(100, 100, 0x1a1a2e, 0x16213e)
    scene.add(gridHelper)

    const axesHelper = new THREE.AxesHelper(3)
    scene.add(axesHelper)

    const carGroup = new THREE.Group()
    carMaterialsRef.current = []

    const bodyGeometry = new THREE.BoxGeometry(1.2, 0.4, 0.8)
    const bodyMaterial = new THREE.MeshPhongMaterial({
      color: 0xe74c3c,
      shininess: 100
    })
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial)
    body.position.y = 0.3
    body.castShadow = true
    body.name = 'carBody'
    carGroup.add(body)
    carMaterialsRef.current.push(bodyMaterial)

    const topGeometry = new THREE.BoxGeometry(0.8, 0.3, 0.6)
    const topMaterial = new THREE.MeshPhongMaterial({
      color: 0xc0392b,
      shininess: 100
    })
    const top = new THREE.Mesh(topGeometry, topMaterial)
    top.position.y = 0.65
    top.castShadow = true
    top.name = 'carTop'
    carGroup.add(top)
    carMaterialsRef.current.push(topMaterial)

    const wheelGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16)
    const wheelMaterial = new THREE.MeshPhongMaterial({ color: 0x2c3e50 })
    const wheelPositions = [
      [-0.4, 0.15, 0.35],
      [0.4, 0.15, 0.35],
      [-0.4, 0.15, -0.35],
      [0.4, 0.15, -0.35]
    ]
    wheelPositions.forEach(pos => {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial)
      wheel.rotation.z = Math.PI / 2
      wheel.position.set(pos[0], pos[1], pos[2])
      wheel.castShadow = true
      carGroup.add(wheel)
    })

    const radarBaseGeometry = new THREE.CylinderGeometry(0.08, 0.1, 0.15, 16)
    const radarBaseMaterial = new THREE.MeshPhongMaterial({ color: 0x34495e })
    const radarBase = new THREE.Mesh(radarBaseGeometry, radarBaseMaterial)
    radarBase.position.set(0, 0.85, 0)
    carGroup.add(radarBase)

    const radarDishGeometry = new THREE.ConeGeometry(0.2, 0.15, 16, 1, true)
    const radarDishMaterial = new THREE.MeshPhongMaterial({
      color: 0x95a5a6,
      side: THREE.DoubleSide,
      shininess: 100
    })
    const radarDish = new THREE.Mesh(radarDishGeometry, radarDishMaterial)
    radarDish.rotation.x = Math.PI
    radarDish.position.set(0, 0.95, 0)
    carGroup.add(radarDish)

    const scanLineGeometry = new THREE.BufferGeometry()
    const scanLinePositions = new Float32Array(6)
    scanLinePositions.set([0, 0.95, 0, 0, 0.95, 15], 0)
    scanLineGeometry.setAttribute('position', new THREE.BufferAttribute(scanLinePositions, 3))
    const scanLineMaterial = new THREE.LineBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.6
    })
    const scanLine = new THREE.Line(scanLineGeometry, scanLineMaterial)
    scanLine.name = 'scanLine'
    carGroup.add(scanLine)

    scene.add(carGroup)
    carGroupRef.current = carGroup

    const pointsGeometry = new THREE.BufferGeometry()
    const positions = new Float32Array(MAX_POINTS * 3)
    const colors = new Float32Array(MAX_POINTS * 3)

    pointsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    pointsGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    pointsGeometry.setDrawRange(0, 0)

    const pointsMaterial = new THREE.PointsMaterial({
      size: 0.08,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      sizeAttenuation: true
    })

    const pointsMesh = new THREE.Points(pointsGeometry, pointsMaterial)
    scene.add(pointsMesh)
    pointsMeshRef.current = pointsMesh

    const lerpAngle = (current: number, target: number, t: number): number => {
      let diff = target - current
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      return current + diff * t
    }

    const normalColor = new THREE.Color(0xe74c3c)
    const normalTopColor = new THREE.Color(0xc0392b)
    const stuckColor = new THREE.Color(0xff0000)

    const animate = (time: number) => {
      animationIdRef.current = requestAnimationFrame(animate)

      const state = useRadarStore.getState()

      if (carGroupRef.current) {
        const scanLine = carGroupRef.current.getObjectByName('scanLine') as THREE.Line
        if (scanLine) {
          scanLine.rotation.y = time * 0.005
        }

        carGroupRef.current.position.x += (state.targetPosition.x - carGroupRef.current.position.x) * POSITION_LERP_SPEED
        carGroupRef.current.position.y += (state.targetPosition.y - carGroupRef.current.position.y) * POSITION_LERP_SPEED
        carGroupRef.current.position.z += (state.targetPosition.z - carGroupRef.current.position.z) * POSITION_LERP_SPEED

        carGroupRef.current.rotation.y = lerpAngle(
          carGroupRef.current.rotation.y,
          state.targetRotation,
          ROTATION_LERP_SPEED
        )

        if (state.stuck.isStuck) {
          const flashIntensity = (Math.sin(time * 0.015) + 1) / 2
          const currentColor = normalColor.clone().lerp(stuckColor, 0.5 + flashIntensity * 0.5)
          carMaterialsRef.current[0].color.copy(currentColor)
          carMaterialsRef.current[1].color.copy(currentColor)
          carMaterialsRef.current[0].emissive.setHex(0xff0000)
          carMaterialsRef.current[0].emissiveIntensity = flashIntensity * 0.8
        } else {
          carMaterialsRef.current[0].color.copy(normalColor)
          carMaterialsRef.current[1].color.copy(normalTopColor)
          carMaterialsRef.current[0].emissive.setHex(0x000000)
          carMaterialsRef.current[0].emissiveIntensity = 0
        }

        const alertLight = scene.getObjectByName('alertLight') as THREE.PointLight
        if (alertLight) {
          if (state.stuck.isStuck) {
            alertLight.position.set(
              carGroupRef.current.position.x,
              carGroupRef.current.position.y + 3,
              carGroupRef.current.position.z
            )
            const flashIntensity = (Math.sin(time * 0.015) + 1) / 2
            alertLight.intensity = flashIntensity * 2
          } else {
            alertLight.intensity = 0
          }
        }

        if (camera && controls && state.stuck.isStuck) {
          const targetCameraX = carGroupRef.current.position.x + 4
          const targetCameraY = carGroupRef.current.position.y + 5
          const targetCameraZ = carGroupRef.current.position.z + 4

          camera.position.x += (targetCameraX - camera.position.x) * CAMERA_ZOOM_LERP
          camera.position.y += (targetCameraY - camera.position.y) * CAMERA_ZOOM_LERP
          camera.position.z += (targetCameraZ - camera.position.z) * CAMERA_ZOOM_LERP

          controls.target.x += (carGroupRef.current.position.x - controls.target.x) * CAMERA_ZOOM_LERP
          controls.target.y += (carGroupRef.current.position.y + 0.5 - controls.target.y) * CAMERA_ZOOM_LERP
          controls.target.z += (carGroupRef.current.position.z - controls.target.z) * CAMERA_ZOOM_LERP
        }
      }

      if (camera && renderer && containerRef.current) {
        const tempVec = new THREE.Vector3(
          carGroupRef.current?.position.x || 0,
          (carGroupRef.current?.position.y || 0) + 2.5,
          carGroupRef.current?.position.z || 0
        )
        tempVec.project(camera)

        const widthHalf = window.innerWidth / 2
        const heightHalf = window.innerHeight / 2

        setStuckLabelPos({
          x: tempVec.x * widthHalf + widthHalf,
          y: -(tempVec.y * heightHalf) + heightHalf
        })
      }

      controls.update()
      renderer.render(scene, camera)
    }
    animate(0)

    const handleResize = () => {
      if (!camera || !renderer) return
      camera.aspect = window.innerWidth / window.innerHeight
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      cancelAnimationFrame(animationIdRef.current)
      if (containerRef.current && renderer.domElement) {
        containerRef.current.removeChild(renderer.domElement)
      }
      renderer.dispose()
    }
  }, [])

  useEffect(() => {
    setShowStuckLabel(stuck.isStuck)
  }, [stuck.isStuck])

  useEffect(() => {
    if (lastUpdate === lastUpdateRef.current || !pointsMeshRef.current) return
    lastUpdateRef.current = lastUpdate

    const geometry = pointsMeshRef.current.geometry
    const positions = geometry.attributes.position.array as Float32Array
    const colors = geometry.attributes.color.array as Float32Array

    const recentPoints = points.slice(-MAX_POINTS)

    for (let i = 0; i < recentPoints.length; i++) {
      const point = recentPoints[i]
      const idx = i * 3

      positions[idx] = point.x
      positions[idx + 1] = point.y
      positions[idx + 2] = point.z

      const rgb = point.color.match(/\d+/g)
      if (rgb) {
        colors[idx] = parseInt(rgb[0]) / 255
        colors[idx + 1] = parseInt(rgb[1]) / 255
        colors[idx + 2] = parseInt(rgb[2]) / 255
      }
    }

    geometry.setDrawRange(0, recentPoints.length)
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.color.needsUpdate = true
    geometry.computeBoundingSphere()
  }, [lastUpdate, points])

  return (
    <>
      <div
        ref={containerRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          zIndex: 0
        }}
      />
      {showStuckLabel && (
        <div
          style={{
            position: 'fixed',
            left: stuckLabelPos.x,
            top: stuckLabelPos.y - 100,
            transform: 'translateX(-50%)',
            zIndex: 100,
            pointerEvents: 'none',
            animation: 'stuckBlink 0.5s ease-in-out infinite alternate'
          }}
        >
          <div
            style={{
              background: 'linear-gradient(135deg, #ff0000, #cc0000)',
              color: '#fff',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 'bold',
              whiteSpace: 'nowrap',
              boxShadow: '0 0 30px rgba(255, 0, 0, 0.8), 0 0 60px rgba(255, 0, 0, 0.4)',
              border: '2px solid #ff6666'
            }}
          >
            🚨 设备卡死，请求救援
          </div>
          <div
            style={{
              position: 'absolute',
              bottom: '-12px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '10px solid transparent',
              borderRight: '10px solid transparent',
              borderTop: '12px solid #cc0000'
            }}
          />
        </div>
      )}
      <style>{`
        @keyframes stuckBlink {
          0% { opacity: 0.7; transform: translateX(-50%) scale(0.95); }
          100% { opacity: 1; transform: translateX(-50%) scale(1.05); }
        }
      `}</style>
    </>
  )
}
