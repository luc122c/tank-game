import {
  CircleGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  RingGeometry,
  SRGBColorSpace,
  Scene,
  TextureLoader,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu'
import type { Object3D, Texture } from 'three/webgpu'
import type { RuntimeRenderer } from '../engine'
import type {
  EnemySnapshot,
  LevelDefinition,
  QualityLevel,
  SimEvent,
  SimSnapshot,
  TankSnapshot,
  WeaponId,
} from '../types'
import { createMaterials, disposeMaterials } from './materials'
import type { GameMaterials } from './materials'
import {
  buildConstructionWalker,
  buildGantryWalker,
  buildPerch,
  buildPickup,
  buildProjectile,
  buildSkitter,
  buildTank,
} from './models'
import { buildCityScene } from './cityScene'
import type { CityScene } from './cityScene'
import { FxSystem } from './fx'
import { chaseCameraTarget } from './camera'
import { createProceduralSkyTexture } from './sky'
import {
  buildSourcedTank,
  computeTankAim,
  disposeTankTemplate,
  loadTankTemplate,
  setTankAim,
  setTankWeapon,
} from './tankModel'
import type { TankTemplate } from './tankModel'
import { disposeVehicleTemplate, loadVehicleTemplate } from './vehicleModel'
import type { VehicleTemplate } from './vehicleModel'

export type RendererBackendInfo = { backend: 'webgpu' | 'webgl2' }

type EnemyMotion = {
  kind: string
  lastX: number
  lastZ: number
  baseX: number
  baseY: number
  baseZ: number
  walkPhase: number
  walkBlend: number
  hoverSeed: number
  attackStart: number
  attackDuration: number
  legs: { mesh: Mesh; baseTilt: number; phase: number }[]
  limbs: { mesh: Mesh; baseX: number; baseZ: number; phase: number; amplitude: number }[]
}

export type GameRendererOptions = {
  quality: QualityLevel
  reducedMotion: boolean
  forceWebGL?: boolean
}

function disposeObject(object: Object3D): void {
  object.traverse((child) => {
    const mesh = child as unknown as Mesh
    if (mesh.isMesh && mesh.geometry) mesh.geometry.dispose()
  })
}

export class GameRenderer implements RuntimeRenderer {
  private readonly canvas: HTMLCanvasElement
  private readonly forceWebGL: boolean
  private quality: QualityLevel
  private reducedMotion: boolean
  private renderer: WebGPURenderer | null = null
  private scene: Scene | null = null
  private camera: PerspectiveCamera | null = null
  private city: CityScene | null = null
  private fx: FxSystem | null = null
  private materials: GameMaterials | null = null
  private sunLight: DirectionalLight | null = null
  private skyTexture: Texture | null = null
  private tankTemplate: TankTemplate | null = null
  private vehicleTemplate: VehicleTemplate | null = null
  private latestSnapshot: SimSnapshot | null = null
  private backendInfo: RendererBackendInfo = { backend: 'webgl2' }
  private viewport = { width: 1280, height: 720, dpr: 1 }
  private cameraReady = false
  private lastRenderTime: number | null = null
  private elapsed = 0
  private readonly smoothedPosition = new Vector3(0, 6, 10)
  private readonly smoothedLookAt = new Vector3(0, 1.5, 0)
  private lockMarker: Mesh | null = null
  private corridorGuide: Group | null = null
  private readonly tankObjects = new Map<string, Group>()
  private readonly tankAllyIndex = new Map<string, number>()
  private readonly enemyObjects = new Map<string, Group>()
  private readonly enemyMotion = new Map<string, EnemyMotion>()
  private readonly pickupObjects = new Map<string, Group>()
  private readonly projectileObjects = new Map<string, Group>()
  private readonly hazardObjects = new Map<string, Mesh>()
  private readonly destructibleObjects = new Map<string, Object3D>()
  private collapsedBuildings = new Set<number>()
  private readonly loadedTextures: Texture[] = []

  constructor(canvas: HTMLCanvasElement, options: GameRendererOptions) {
    this.canvas = canvas
    this.quality = options.quality
    this.reducedMotion = options.reducedMotion
    this.forceWebGL = options.forceWebGL === true
  }

  getBackendInfo(): RendererBackendInfo {
    return { ...this.backendInfo }
  }

  async init(level: LevelDefinition, onProgress?: (fraction: number) => void): Promise<void> {
    try {
      onProgress?.(0)
      const renderer = new WebGPURenderer({
        canvas: this.canvas,
        antialias: this.quality === 'high',
        forceWebGL: this.forceWebGL,
      })
      this.renderer = renderer
      await renderer.init()
      const isWebGPU = Boolean((renderer.backend as unknown as { isWebGPUBackend?: boolean })?.isWebGPUBackend)
      this.backendInfo = { backend: isWebGPU ? 'webgpu' : 'webgl2' }
      console.info(`tank-game renderer backend: ${this.backendInfo.backend}`)
      onProgress?.(0.5)

      this.materials = createMaterials()
      const scene = new Scene()
      const skyTexture = createProceduralSkyTexture()
      this.skyTexture = skyTexture
      scene.background = skyTexture
      scene.fog = new Fog(level.environment.fogColor, 38, 96)
      this.scene = scene

      const camera = new PerspectiveCamera(level.camera.fovDeg, 16 / 9, 0.1, 180)
      this.camera = camera

      const hemi = new HemisphereLight(0xffffff, 0x475569, 1.25)
      scene.add(hemi)
      const sun = new DirectionalLight(0xfff5e6, 2.1)
      sun.position.set(14, 24, 12)
      sun.castShadow = this.quality === 'high'
      sun.shadow.mapSize.set(1024, 1024)
      sun.shadow.camera.near = 1
      sun.shadow.camera.far = 90
      sun.shadow.camera.left = -34
      sun.shadow.camera.right = 34
      sun.shadow.camera.top = 34
      sun.shadow.camera.bottom = -34
      scene.add(sun)
      this.sunLight = sun

      this.fx = new FxSystem(scene, { quality: this.quality, reducedMotion: this.reducedMotion })

      const lockMarker = new Mesh(new RingGeometry(0.82, 1, 24), this.materials.lockMarker)
      lockMarker.name = 'lock-marker'
      lockMarker.rotation.x = -Math.PI / 2
      lockMarker.position.y = 0.16
      lockMarker.visible = false
      lockMarker.renderOrder = 5
      scene.add(lockMarker)
      this.lockMarker = lockMarker

      const corridor = new Group()
      corridor.name = 'corridor-guide'
      const corridorPlane = new Mesh(new PlaneGeometry(1.1, 16), this.materials.corridor)
      corridorPlane.name = 'corridor-plane'
      corridorPlane.rotation.x = -Math.PI / 2
      corridorPlane.position.set(0, 0.04, -8)
      corridor.add(corridorPlane)
      scene.add(corridor)
      this.corridorGuide = corridor

      const width = this.canvas.clientWidth || 1280
      const height = this.canvas.clientHeight || 720
      const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1
      this.resize(width, height, dpr)

      try {
        this.tankTemplate = await loadTankTemplate((fraction) => {
          onProgress?.(0.5 + 0.2 * fraction)
        })
      } catch (error) {
        this.tankTemplate = null
        console.warn('tank-game tank model unavailable; using the fallback tank', error)
      }

      try {
        this.vehicleTemplate = await loadVehicleTemplate((fraction) => {
          onProgress?.(0.7 + 0.1 * fraction)
        })
      } catch (error) {
        this.vehicleTemplate = null
        console.warn('tank-game vehicle model unavailable; using the fallback prop', error)
      }

      this.city = buildCityScene(level, this.materials, this.vehicleTemplate)
      scene.add(this.city.group)
      this.city.group.traverse((object) => {
        const id = object.userData.destructibleId
        if (typeof id === 'string') this.destructibleObjects.set(id, object)
      })

      const textureBase = this.tankTemplate ? 0.7 : 0.5
      const textureKeys = level.assets.textures ?? []
      if (textureKeys.length === 0) {
        onProgress?.(1)
      } else {
        await this.loadCityTextures(textureKeys, (fraction) => {
          onProgress?.(textureBase + (1 - textureBase) * fraction)
        })
      }
    } catch (error) {
      try {
        this.renderer?.dispose()
      } catch {
        // ignore cleanup failure while reporting the init error
      }
      this.renderer = null
      const reason = error instanceof Error && error.message ? error.message : 'renderer setup failed'
      throw new Error(`Could not initialize the game renderer: ${reason}`)
    }
  }

  private async loadCityTextures(keys: string[], onProgress?: (fraction: number) => void): Promise<void> {
    const loader = new TextureLoader()
    const total = Math.max(1, keys.length)
    let loaded = 0
    for (const key of keys) {
      try {
        const texture = await loader.loadAsync(`/textures/${key}.webp`)
        texture.wrapS = RepeatWrapping
        texture.wrapT = RepeatWrapping
        texture.colorSpace = SRGBColorSpace
        this.applyCityTexture(key, texture)
        this.loadedTextures.push(texture)
      } catch {
        // Missing/broken textures fall back to the flat material colour in materials.ts.
      }
      loaded += 1
      onProgress?.(loaded / total)
    }
  }

  private applyCityTexture(key: string, texture: Texture): void {
    const materials = this.materials
    if (!materials) return
    const apply = (material: { map: Texture | null; color: { set: (value: string) => unknown }; needsUpdate: boolean }, repeatX: number, repeatY: number) => {
      material.map = texture
      material.color.set('#ffffff')
      material.needsUpdate = true
      texture.repeat.set(repeatX, repeatY)
    }
    if (key === 'asphalt') {
      apply(materials.roadAsphalt, 10, 8)
      return
    }
    if (key === 'concrete') {
      const seen = new Set<unknown>()
      for (const material of [materials.cityConcrete, materials.buildingConcrete]) {
        if (seen.has(material)) continue
        seen.add(material)
        apply(material, 4, 4)
      }
      return
    }
    if (key === 'facade') {
      const seen = new Set<unknown>()
      for (const material of [materials.cityFacade, materials.buildingFacade]) {
        if (seen.has(material)) continue
        seen.add(material)
        apply(material, 2, 2)
      }
    }
  }

  sync(snapshot: SimSnapshot, events: SimEvent[]): void {
    this.latestSnapshot = snapshot
    if (!this.scene || !this.materials || !this.city) return

    for (const event of events) {
      if (event.type === 'building-collapsed') this.collapseBuilding(event.defIndex)
    }

    this.syncTanks(snapshot)
    this.syncEnemies(snapshot)
    this.handleEnemyAttackEvents(events)
    this.syncPickups(snapshot)
    this.syncProjectiles(snapshot)
    this.syncHazards(snapshot)
    this.syncDestructibles(snapshot)
    this.syncPlayerAids(snapshot)
    this.fx?.handleEvents(events, snapshot)
  }

  private syncTanks(snapshot: SimSnapshot): void {
    const scene = this.scene!
    const seen = new Set<string>()
    for (const tank of snapshot.tanks) {
      seen.add(tank.participantId)
      let object = this.tankObjects.get(tank.participantId)
      if (!object) {
        let allyIndex: 0 | 1 | 2 = 0
        if (tank.role === 'ally') {
          if (!this.tankAllyIndex.has(tank.participantId)) {
            const used = new Set(this.tankAllyIndex.values())
            let candidate = 0
            while (used.has(candidate) && candidate < 2) candidate += 1
            this.tankAllyIndex.set(tank.participantId, candidate)
          }
          allyIndex = Math.min(2, this.tankAllyIndex.get(tank.participantId) ?? 0) as 0 | 1 | 2
        }
        const variant = tank.role === 'player' ? 'player' : 'ally'
        object = this.tankTemplate
          ? buildSourcedTank(this.tankTemplate, variant, allyIndex, this.materials!)
          : buildTank(variant, allyIndex, this.materials!)
        object.name = `tank-${tank.participantId}`
        scene.add(object)
        this.tankObjects.set(tank.participantId, object)
      }
      object.position.set(tank.x, 0, tank.z)
      object.rotation.y = -tank.heading
      object.visible = tank.alive
      if (this.tankTemplate) {
        setTankWeapon(object, tank.weapon)
        const target = tank.lockTargetId ? snapshot.enemies.find((enemy) => enemy.id === tank.lockTargetId) : undefined
        const aim = computeTankAim(tank, target, this.tankTemplate.gunPivot.y)
        setTankAim(object, aim.yawRight, aim.pitchUp)
      }
    }
    for (const [id, object] of this.tankObjects) {
      if (seen.has(id)) continue
      scene.remove(object)
      disposeObject(object)
      this.tankObjects.delete(id)
    }
  }

  private syncEnemies(snapshot: SimSnapshot): void {
    const scene = this.scene!
    const seen = new Set<string>()
    for (const enemy of snapshot.enemies) {
      seen.add(enemy.id)
      let object = this.enemyObjects.get(enemy.id)
      if (!object) {
        object = this.buildEnemy(enemy)
        scene.add(object)
        this.enemyObjects.set(enemy.id, object)
        this.enemyMotion.set(enemy.id, this.createEnemyMotion(object, enemy))
      }
      const motion = this.enemyMotion.get(enemy.id)!
      const lift = enemy.kind === 'perch' ? Math.max(0, enemy.aimHeight - 0.5) : 0
      const dx = enemy.x - motion.lastX
      const dz = enemy.z - motion.lastZ
      const distance = Math.hypot(dx, dz)
      motion.lastX = enemy.x
      motion.lastZ = enemy.z
      motion.baseX = enemy.x
      motion.baseY = lift
      motion.baseZ = enemy.z
      if (enemy.kind === 'skitter') {
        if (distance > 0.001) {
          motion.walkPhase += distance * 7.5
          motion.walkBlend = Math.min(1, motion.walkBlend + 0.35)
          object.rotation.y = Math.atan2(-dx, -dz)
        } else {
          motion.walkBlend = Math.max(0, motion.walkBlend - 0.08)
        }
      } else if (enemy.kind === 'mini-boss' || enemy.kind === 'boss') {
        if (distance > 0.001) {
          motion.walkPhase += distance * (enemy.kind === 'boss' ? 1.5 : 2.1)
          motion.walkBlend = Math.min(1, motion.walkBlend + 0.2)
        } else {
          motion.walkBlend = Math.max(0, motion.walkBlend - 0.06)
        }
        // Simulation drives a smoothly turning, sticky heading; never snap to a different tank here.
        object.rotation.y = -enemy.heading
      }
      object.position.set(enemy.x, lift, enemy.z)
      object.visible = enemy.alive
      this.applyEnemyMotion(object, motion)
    }
    for (const [id, object] of this.enemyObjects) {
      if (seen.has(id)) continue
      scene.remove(object)
      disposeObject(object)
      this.enemyObjects.delete(id)
      this.enemyMotion.delete(id)
    }
  }

  private createEnemyMotion(object: Group, enemy: EnemySnapshot): EnemyMotion {
    const legs: EnemyMotion['legs'] = []
    object.traverse((child) => {
      const mesh = child as Mesh
      if (!mesh.isMesh || mesh.userData.walkerLeg !== true) return
      legs.push({
        mesh,
        baseTilt: Number(mesh.userData.walkBaseTilt) || 0,
        phase: Number(mesh.userData.walkPhase) || 0,
      })
    })
    const limbs: EnemyMotion['limbs'] = []
    const limbSpecs: { name: string; phase: number; amplitude: number }[] = enemy.kind === 'mini-boss'
      ? [
          { name: 'leg-left', phase: 0, amplitude: 0.28 },
          { name: 'leg-right', phase: Math.PI, amplitude: 0.28 },
        ]
      : enemy.kind === 'boss'
        ? [
            { name: 'leg-upper-left', phase: 0, amplitude: 0.12 },
            { name: 'leg-lower-left', phase: Math.PI, amplitude: 0.08 },
            { name: 'leg-upper-right', phase: Math.PI, amplitude: 0.12 },
            { name: 'leg-lower-right', phase: 0, amplitude: 0.08 },
          ]
        : []
    for (const spec of limbSpecs) {
      const mesh = object.getObjectByName(spec.name) as Mesh | undefined
      if (!mesh) continue
      limbs.push({
        mesh,
        baseX: mesh.rotation.x,
        baseZ: mesh.rotation.z,
        phase: spec.phase,
        amplitude: spec.amplitude,
      })
    }
    let hash = 0
    for (const character of enemy.id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
    return {
      kind: enemy.kind,
      lastX: enemy.x,
      lastZ: enemy.z,
      baseX: enemy.x,
      baseY: 0,
      baseZ: enemy.z,
      walkPhase: 0,
      walkBlend: 0,
      hoverSeed: (hash % 628) / 100,
      attackStart: Number.NEGATIVE_INFINITY,
      attackDuration: 0.34,
      legs,
      limbs,
    }
  }

  private handleEnemyAttackEvents(events: SimEvent[]): void {
    for (const event of events) {
      let sourceId: string | null = null
      let duration = 0.34
      if (event.type === 'enemy-attack') {
        sourceId = event.id
        if (event.durationTicks) duration = Math.max(0.2, event.durationTicks / 60)
      } else if (event.type === 'tank-damaged' && event.sourceId) {
        sourceId = event.sourceId
      } else if (event.type === 'shot-fired' && event.weapon === 'enemy') {
        sourceId = event.ownerId
      }
      if (!sourceId) continue
      const motion = this.enemyMotion.get(sourceId)
      if (!motion) continue
      motion.attackStart = this.elapsed
      motion.attackDuration = duration
    }
  }

  private applyEnemyMotion(object: Group, motion: EnemyMotion): void {
    const attackAge = this.elapsed - motion.attackStart
    const duration = Math.max(0.1, motion.attackDuration)
    const attackPulse = attackAge >= 0 && attackAge <= duration
      ? Math.sin((attackAge / duration) * Math.PI)
      : 0

    if (motion.kind === 'skitter') {
      for (const leg of motion.legs) {
        const swing = Math.sin(motion.walkPhase + leg.phase) * 0.5 * motion.walkBlend
        const lift = Math.max(0, Math.cos(motion.walkPhase + leg.phase)) * 0.12 * motion.walkBlend
        leg.mesh.rotation.x = swing
        leg.mesh.rotation.z = leg.baseTilt + Math.sign(leg.baseTilt) * lift
      }
      const bob = Math.abs(Math.sin(motion.walkPhase * 2)) * 0.07 * motion.walkBlend
      const forwardX = -Math.sin(object.rotation.y)
      const forwardZ = -Math.cos(object.rotation.y)
      const lunge = attackPulse * 0.48
      object.position.set(
        motion.baseX + forwardX * lunge,
        motion.baseY + bob - attackPulse * 0.03,
        motion.baseZ + forwardZ * lunge,
      )
      object.rotation.x = 0
      object.rotation.z = 0
      object.scale.set(1 + 0.07 * attackPulse, 1 - 0.12 * attackPulse, 1 + 0.07 * attackPulse)
      return
    }
    if (motion.kind === 'perch') {
      object.position.set(motion.baseX, motion.baseY + Math.sin(this.elapsed * 2.4 + motion.hoverSeed) * 0.08, motion.baseZ)
      object.rotation.x = 0.24 * attackPulse
      object.rotation.z = 0
      object.scale.set(1 + 0.05 * attackPulse, 1 - 0.05 * attackPulse, 1 + 0.05 * attackPulse)
      const glow = object.getObjectByName('thruster-glow')
      if (glow) {
        const pulse = 1 + Math.sin(this.elapsed * 5 + motion.hoverSeed) * 0.12 + attackPulse * 0.4
        glow.scale.set(pulse, 1, pulse)
      }
      return
    }
    if (motion.kind === 'mini-boss' || motion.kind === 'boss') {
      const heavy = motion.kind === 'boss'
      const bob = Math.abs(Math.sin(motion.walkPhase * 2)) * (heavy ? 0.16 : 0.1) * motion.walkBlend
      for (const limb of motion.limbs) {
        limb.mesh.rotation.x = limb.baseX + Math.sin(motion.walkPhase + limb.phase) * limb.amplitude * motion.walkBlend
        limb.mesh.rotation.z = limb.baseZ
      }
      object.position.set(motion.baseX, motion.baseY + bob - attackPulse * 0.22, motion.baseZ)
      object.rotation.x = attackPulse * 0.08
      object.rotation.z = Math.sin(motion.walkPhase) * 0.025 * motion.walkBlend
      object.scale.set(1, 1, 1)
    }
  }

  private updateEnemyMotion(): void {
    for (const [id, object] of this.enemyObjects) {
      const motion = this.enemyMotion.get(id)
      if (!motion) continue
      this.applyEnemyMotion(object, motion)
    }
  }

  private buildEnemy(enemy: EnemySnapshot): Group {
    const materials = this.materials!
    if (enemy.kind === 'skitter') return buildSkitter(materials, enemy.volatile)
    if (enemy.kind === 'perch') return buildPerch(materials, enemy.volatile)
    if (enemy.kind === 'mini-boss') return buildConstructionWalker(materials)
    return buildGantryWalker(materials)
  }

  private syncPickups(snapshot: SimSnapshot): void {
    const scene = this.scene!
    const seen = new Set<string>()
    for (const pickup of snapshot.pickups) {
      seen.add(pickup.id)
      let object = this.pickupObjects.get(pickup.id)
      if (!object) {
        object = buildPickup(pickup.kind, this.materials!)
        scene.add(object)
        this.pickupObjects.set(pickup.id, object)
      }
      object.position.set(pickup.x, 0, pickup.z)
    }
    for (const [id, object] of this.pickupObjects) {
      if (seen.has(id)) continue
      scene.remove(object)
      disposeObject(object)
      this.pickupObjects.delete(id)
    }
  }

  private syncProjectiles(snapshot: SimSnapshot): void {
    const scene = this.scene!
    const seen = new Set<string>()
    for (const projectile of snapshot.projectiles) {
      seen.add(projectile.id)
      let object = this.projectileObjects.get(projectile.id)
      if (!object) {
        const kind: WeaponId | 'enemy' = projectile.ownerKind === 'enemy' ? 'enemy' : projectile.weapon as WeaponId
        object = buildProjectile(kind, this.materials!)
        scene.add(object)
        this.projectileObjects.set(projectile.id, object)
      }
      object.position.set(projectile.x, projectile.y, projectile.z)
      object.rotation.y = -projectile.heading
    }
    for (const [id, object] of this.projectileObjects) {
      if (seen.has(id)) continue
      scene.remove(object)
      disposeObject(object)
      this.projectileObjects.delete(id)
    }
  }

  private syncHazards(snapshot: SimSnapshot): void {
    const scene = this.scene!
    const seen = new Set<string>()
    for (const hazard of snapshot.hazards) {
      seen.add(hazard.id)
      let mesh = this.hazardObjects.get(hazard.id)
      if (!mesh) {
        mesh = new Mesh(new CircleGeometry(1, 24), this.materials!.hazard)
        mesh.name = `hazard-${hazard.id}`
        mesh.rotation.x = -Math.PI / 2
        mesh.position.y = 0.06
        mesh.renderOrder = 2
        scene.add(mesh)
        this.hazardObjects.set(hazard.id, mesh)
      }
      mesh.position.set(hazard.x, 0.06, hazard.z)
      mesh.scale.set(hazard.radius, hazard.radius, 1)
    }
    for (const [id, mesh] of this.hazardObjects) {
      if (seen.has(id)) continue
      scene.remove(mesh)
      mesh.geometry.dispose()
      this.hazardObjects.delete(id)
    }
  }

  private syncDestructibles(snapshot: SimSnapshot): void {
    for (const destructible of snapshot.destructibles) {
      const object = this.destructibleObjects.get(destructible.id)
      if (!object) continue
      if (destructible.destroyed) {
        if (destructible.kind === 'hero-building') this.collapseBuilding(destructible.defIndex)
        else object.visible = false
      } else {
        object.visible = true
      }
    }
  }

  private collapseBuilding(index: number): void {
    if (this.collapsedBuildings.has(index)) return
    this.collapsedBuildings.add(index)
    this.city?.updateBuildingCollapse(index)
  }

  private syncPlayerAids(snapshot: SimSnapshot): void {
    const player = snapshot.tanks.find((tank) => tank.role === 'player')
    const lockTarget = player?.lockTargetId
      ? snapshot.enemies.find((enemy) => enemy.id === player.lockTargetId && enemy.alive)
      : undefined
    if (this.lockMarker) {
      if (lockTarget && player?.alive) {
        this.lockMarker.visible = true
        this.lockMarker.position.set(lockTarget.x, 0.16, lockTarget.z)
        const radius = Math.max(0.8, Math.min(6, lockTarget.aimRadius + 0.4))
        this.lockMarker.scale.set(radius, radius, 1)
      } else {
        this.lockMarker.visible = false
      }
    }
    if (this.corridorGuide) {
      if (player?.alive) {
        this.corridorGuide.visible = true
        this.corridorGuide.position.set(player.x, 0, player.z)
        this.corridorGuide.rotation.y = -player.heading
      } else {
        this.corridorGuide.visible = false
      }
    }
  }

  render(_alpha: number): void {
    if (!this.renderer || !this.scene || !this.camera) return
    const now = typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000
    const dt = this.lastRenderTime === null ? 0 : Math.min(0.05, Math.max(0, now - this.lastRenderTime))
    this.lastRenderTime = now
    this.elapsed += dt
    this.fx?.update(dt)
    this.city?.update(dt)
    this.updateEnemyMotion()

    const player: TankSnapshot | undefined = this.latestSnapshot?.tanks.find((tank) => tank.role === 'player')
    if (player) {
      const target = chaseCameraTarget(player, this.camera.aspect)
      const desiredPosition = new Vector3(target.position.x, target.position.y, target.position.z)
      const desiredLook = new Vector3(target.lookAt.x, target.lookAt.y, target.lookAt.z)
      if (!this.cameraReady) {
        this.smoothedPosition.copy(desiredPosition)
        this.smoothedLookAt.copy(desiredLook)
        this.cameraReady = true
      } else {
        this.smoothedPosition.lerp(desiredPosition, 0.18)
        this.smoothedLookAt.lerp(desiredLook, 0.22)
      }
      const shake = this.fx?.getShakeOffset() ?? { x: 0, y: 0, z: 0 }
      this.camera.position.set(
        this.smoothedPosition.x + shake.x,
        this.smoothedPosition.y + shake.y,
        this.smoothedPosition.z + shake.z,
      )
      this.camera.lookAt(this.smoothedLookAt)
    }
    this.renderer.render(this.scene, this.camera)
  }

  reset(): void {
    this.collapsedBuildings.clear()
    this.city?.reset()
    this.fx?.reset()
    this.latestSnapshot = null
    this.cameraReady = false
  }

  resize(width: number, height: number, dpr: number): void {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return
    this.viewport = { width, height, dpr: Number.isFinite(dpr) && dpr > 0 ? dpr : 1 }
    if (this.camera) {
      this.camera.aspect = width / height
      this.camera.updateProjectionMatrix()
    }
    if (this.renderer) {
      const ratioCap = this.quality === 'high' ? 2 : 1.5
      this.renderer.setPixelRatio(Math.min(this.viewport.dpr, ratioCap))
      this.renderer.setSize(width, height, false)
    }
  }

  setQuality(quality: QualityLevel): void {
    this.quality = quality
    if (this.sunLight) this.sunLight.castShadow = quality === 'high'
    this.fx?.setQuality(quality)
    if (this.renderer) this.resize(this.viewport.width, this.viewport.height, this.viewport.dpr)
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion
    this.fx?.setReducedMotion(reducedMotion)
  }

  dispose(): void {
    const scene = this.scene
    this.fx?.dispose()
    this.fx = null
    this.lastRenderTime = null
    if (scene) {
      scene.traverse((object) => {
        const mesh = object as unknown as Mesh
        if (mesh.isMesh && mesh.geometry) mesh.geometry.dispose()
      })
      scene.clear()
    }
    for (const map of [this.tankObjects, this.enemyObjects, this.pickupObjects, this.projectileObjects]) {
      map.clear()
    }
    this.enemyMotion.clear()
    for (const mesh of this.hazardObjects.values()) mesh.geometry.dispose()
    this.hazardObjects.clear()
    this.destructibleObjects.clear()
    this.collapsedBuildings.clear()
    for (const texture of this.loadedTextures) texture.dispose()
    this.loadedTextures.length = 0
    this.lockMarker = null
    this.corridorGuide = null
    this.city = null
    this.skyTexture?.dispose()
    this.skyTexture = null
    disposeTankTemplate(this.tankTemplate)
    this.tankTemplate = null
    disposeVehicleTemplate(this.vehicleTemplate)
    this.vehicleTemplate = null
    this.scene = null
    this.camera = null
    this.latestSnapshot = null
    this.sunLight = null
    if (this.materials) {
      disposeMaterials(this.materials)
      this.materials = null
    }
    this.renderer?.dispose()
    this.renderer = null
    this.cameraReady = false
    this.elapsed = 0
  }
}
