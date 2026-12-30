import {
  Box3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  TorusGeometry,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu'
import type { Object3D } from 'three/webgpu'
import { createMaterials, disposeMaterials } from './materials'
import type { GameMaterials } from './materials'
import { buildShowcaseModel } from './showcase'
import { setModelWireframe } from './wireframe'
import { disposeTankTemplate, loadTankTemplate } from './tankModel'
import type { TankTemplate } from './tankModel'
import { disposeVehicleTemplate, loadVehicleTemplate } from './vehicleModel'
import type { VehicleTemplate } from './vehicleModel'
import type { ShowcaseModelEntry } from '../../data/modelGuide'

type ViewerAnimation = 'skitter' | 'perch' | null

type ViewerLeg = {
  mesh: Mesh
  baseTilt: number
  phase: number
}

export type ModelViewerSceneOptions = {
  reducedMotion?: boolean
}

export class ModelViewerScene {
  private readonly canvas: HTMLCanvasElement
  private readonly reducedMotion: boolean
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(32, 16 / 10, 0.1, 80)
  private readonly turntable = new Group()
  private renderer: WebGPURenderer | null = null
  private materials: GameMaterials | null = null
  private tankTemplate: TankTemplate | null = null
  private vehicleTemplate: VehicleTemplate | null = null
  private pedestal: Mesh | null = null
  private pedestalMaterial: MeshStandardMaterial | null = null
  private accentRing: Mesh | null = null
  private accentMaterial: MeshBasicMaterial | null = null
  private currentModel: Object3D | null = null
  private currentAnimation: ViewerAnimation = null
  private legs: ViewerLeg[] = []
  private glow: Object3D | null = null
  private wireframe = false
  private modelBaseY = 0
  private walkPhase = 0
  private elapsed = 0
  private raf = 0
  private lastTime = 0
  private disposed = false
  private resizeObserver: ResizeObserver | null = null

  constructor(canvas: HTMLCanvasElement, options: ModelViewerSceneOptions = {}) {
    this.canvas = canvas
    this.reducedMotion = options.reducedMotion === true
  }

  async init(entry: ShowcaseModelEntry): Promise<void> {
    const renderer = await this.createRenderer()
    this.renderer = renderer
    if (this.disposed) {
      renderer.dispose()
      this.renderer = null
      return
    }

    this.materials = createMaterials()
    try {
      this.tankTemplate = await loadTankTemplate()
    } catch {
      this.tankTemplate = null
    }
    try {
      this.vehicleTemplate = await loadVehicleTemplate()
    } catch {
      this.vehicleTemplate = null
    }
    if (this.disposed) {
      disposeTankTemplate(this.tankTemplate)
      this.tankTemplate = null
      disposeVehicleTemplate(this.vehicleTemplate)
      this.vehicleTemplate = null
      return
    }
    this.scene.background = new Color('#20232c')
    this.scene.add(new HemisphereLight('#fff8ef', '#313642', 1.8))
    const key = new DirectionalLight('#fff2dd', 2.7)
    key.position.set(4.5, 6.5, 5)
    this.scene.add(key)
    const rim = new DirectionalLight('#ffb066', 1.5)
    rim.position.set(-5, 3, -4)
    this.scene.add(rim)

    const pedestalMaterial = new MeshStandardMaterial({ color: '#191919', roughness: 0.85, metalness: 0.12 })
    const pedestal = new Mesh(new CylinderGeometry(1.28, 1.38, 0.16, 36), pedestalMaterial)
    pedestal.position.y = -0.08
    this.scene.add(pedestal)
    this.pedestal = pedestal
    this.pedestalMaterial = pedestalMaterial

    const accentMaterial = new MeshBasicMaterial({ color: '#ff8008' })
    const ring = new Mesh(new TorusGeometry(1.3, 0.032, 8, 48), accentMaterial)
    ring.rotation.x = Math.PI / 2
    ring.position.y = -0.01
    this.scene.add(ring)
    this.accentRing = ring
    this.accentMaterial = accentMaterial

    this.turntable.name = 'model-turntable'
    this.scene.add(this.turntable)
    this.camera.position.set(3.1, 2.2, 4.6)
    this.camera.lookAt(0, 0.95, 0)
    this.resize(this.canvas.clientWidth || 640, this.canvas.clientHeight || 400)
    this.setModel(entry)

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize(this.canvas.clientWidth, this.canvas.clientHeight)
      })
      this.resizeObserver.observe(this.canvas)
    }
    this.raf = requestAnimationFrame(this.loop)
  }

  private async createRenderer(): Promise<WebGPURenderer> {
    const gpu = typeof navigator !== 'undefined'
      ? (navigator as Navigator & { gpu?: { requestAdapter?: () => Promise<unknown | null> } }).gpu
      : undefined
    if (gpu?.requestAdapter) {
      try {
        if (await gpu.requestAdapter()) {
          const webgpu = new WebGPURenderer({ canvas: this.canvas, antialias: true })
          try {
            await webgpu.init()
            return webgpu
          } catch {
            try {
              webgpu.dispose()
            } catch {
              // ignore cleanup failure and try the WebGL 2 fallback
            }
          }
        }
      } catch {
        // fall through to the WebGL 2 fallback
      }
    }
    const fallback = new WebGPURenderer({ canvas: this.canvas, antialias: true, forceWebGL: true })
    await fallback.init()
    return fallback
  }

  setModel(entry: ShowcaseModelEntry): void {
    if (!this.materials) return
    const object = buildShowcaseModel(entry.id, this.materials, this.tankTemplate, this.vehicleTemplate)
    if (!object) throw new Error(`Unknown showcase model: ${entry.id}`)
    this.clearCurrentModel()

    const bounds = new Box3().setFromObject(object)
    const size = bounds.getSize(new Vector3())
    const center = bounds.getCenter(new Vector3())
    const maxDimension = Math.max(size.x, size.y, size.z, 0.001)
    const scale = 2.45 / maxDimension
    object.scale.setScalar(scale)
    // Lift the model slightly off the pedestal so the accent ring and base never intersect it.
    object.position.set(-center.x * scale, -bounds.min.y * scale + 0.06, -center.z * scale)

    this.currentModel = object
    setModelWireframe(object, this.wireframe)
    this.modelBaseY = object.position.y
    this.currentAnimation = entry.animation ?? null
    this.legs = []
    this.glow = null
    if (entry.animation === 'skitter') {
      object.traverse((child) => {
        const mesh = child as Mesh
        if (!mesh.isMesh || mesh.userData.walkerLeg !== true) return
        this.legs.push({
          mesh,
          baseTilt: Number(mesh.userData.walkBaseTilt) || 0,
          phase: Number(mesh.userData.walkPhase) || 0,
        })
      })
    } else if (entry.animation === 'perch') {
      this.glow = object.getObjectByName('thruster-glow') ?? null
    }
    this.walkPhase = 0
    this.turntable.rotation.y = Math.PI - 0.35
    this.turntable.add(object)
  }

  setWireframe(enabled: boolean): void {
    this.wireframe = enabled
    if (this.currentModel) setModelWireframe(this.currentModel, enabled)
  }

  resize(width: number, height: number): void {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    if (!this.renderer) return
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1
    this.renderer.setPixelRatio(Math.min(dpr, 2))
    this.renderer.setSize(width, height, false)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf)
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.clearCurrentModel()
    this.turntable.removeFromParent()
    if (this.pedestal) {
      this.pedestal.geometry.dispose()
      this.pedestal.removeFromParent()
      this.pedestal = null
    }
    this.pedestalMaterial?.dispose()
    this.pedestalMaterial = null
    if (this.accentRing) {
      this.accentRing.geometry.dispose()
      this.accentRing.removeFromParent()
      this.accentRing = null
    }
    this.accentMaterial?.dispose()
    this.accentMaterial = null
    this.scene.clear()
    disposeTankTemplate(this.tankTemplate)
    this.tankTemplate = null
    disposeVehicleTemplate(this.vehicleTemplate)
    this.vehicleTemplate = null
    if (this.materials) {
      disposeMaterials(this.materials)
      this.materials = null
    }
    this.renderer?.dispose()
    this.renderer = null
  }

  private readonly loop = (time: number): void => {
    if (this.disposed || !this.renderer) return
    const dt = this.lastTime === 0 ? 0 : Math.min(0.05, Math.max(0, (time - this.lastTime) / 1000))
    this.lastTime = time
    this.update(dt)
    this.renderer.render(this.scene, this.camera)
    this.raf = requestAnimationFrame(this.loop)
  }

  private update(dt: number): void {
    if (this.reducedMotion) return
    this.elapsed += dt
    this.turntable.rotation.y += dt * 0.42
    if (!this.currentModel) return
    if (this.currentAnimation === 'skitter' && this.legs.length > 0) {
      this.walkPhase += dt * 8
      for (const leg of this.legs) {
        const swing = Math.sin(this.walkPhase + leg.phase) * 0.5
        const lift = Math.max(0, Math.cos(this.walkPhase + leg.phase)) * 0.12
        leg.mesh.rotation.x = swing
        leg.mesh.rotation.z = leg.baseTilt + Math.sign(leg.baseTilt) * lift
      }
      this.currentModel.position.y = this.modelBaseY + Math.abs(Math.sin(this.walkPhase * 2)) * 0.04
    } else if (this.currentAnimation === 'perch') {
      this.currentModel.position.y = this.modelBaseY + Math.sin(this.elapsed * 2.4) * 0.045
      if (this.glow) {
        const pulse = 1 + Math.sin(this.elapsed * 5) * 0.12
        this.glow.scale.set(pulse, 1, pulse)
      }
    }
  }

  private clearCurrentModel(): void {
    const model = this.currentModel
    if (!model) return
    model.traverse((object) => {
      const mesh = object as Mesh
      if (mesh.isMesh && mesh.geometry) mesh.geometry.dispose()
    })
    this.turntable.remove(model)
    this.currentModel = null
    this.currentAnimation = null
    this.legs = []
    this.glow = null
    this.walkPhase = 0
  }
}
