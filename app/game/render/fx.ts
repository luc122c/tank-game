import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
} from 'three/webgpu'
import type { BufferGeometry, Object3D } from 'three/webgpu'
import type { QualityLevel, SimEvent, SimSnapshot } from '../types'
import { createScorchTexture } from './scorch'

export class FxPool<T> {
  private readonly items: T[] = []
  private readonly active: T[] = []
  private readonly free: T[] = []
  readonly capacity: number

  constructor(capacity: number, factory: (index: number) => T) {
    const safeCapacity = Number.isFinite(capacity) ? Math.max(0, Math.floor(capacity)) : 0
    this.capacity = safeCapacity
    for (let index = 0; index < safeCapacity; index += 1) {
      const item = factory(index)
      this.items.push(item)
      this.free.push(item)
    }
  }

  get activeCount(): number {
    return this.active.length
  }

  acquire(): T | null {
    if (this.capacity === 0) return null
    if (this.free.length > 0) {
      const item = this.free.pop()!
      this.active.push(item)
      return item
    }
    if (this.active.length > 0) {
      // Pool is full: recycle the oldest (least-recently acquired) active item predictably.
      const oldest = this.active.shift()!
      this.active.push(oldest)
      return oldest
    }
    return null
  }

  release(item: T): void {
    const index = this.active.indexOf(item)
    if (index < 0) return
    this.active.splice(index, 1)
    this.free.push(item)
  }

  forEachActive(callback: (item: T, index: number) => void): void {
    const snapshot = [...this.active]
    snapshot.forEach((item, index) => callback(item, index))
  }
}

type FxKind = 'explosion' | 'debris' | 'dust' | 'muzzle' | 'tracer' | 'decal' | 'ring'

type FxItem = {
  kind: FxKind
  mesh: Mesh
  material: MeshBasicMaterial
  active: boolean
  age: number
  lifetime: number
  scaleFrom: number
  scaleTo: number
  opacityFrom: number
  opacityTo: number
  velocityX: number
  velocityY: number
  velocityZ: number
  gravity: number
  spinX: number
  spinY: number
}

type PoolSet = {
  explosion: FxPool<FxItem>
  debris: FxPool<FxItem>
  dust: FxPool<FxItem>
  muzzle: FxPool<FxItem>
  tracer: FxPool<FxItem>
  decal: FxPool<FxItem>
  ring: FxPool<FxItem>
}

type BaseMaterials = {
  explosion: MeshBasicMaterial
  debris: MeshBasicMaterial
  dust: MeshBasicMaterial
  muzzle: MeshBasicMaterial
  tracer: MeshBasicMaterial
  decal: MeshBasicMaterial
  ring: MeshBasicMaterial
}

export type FxSystemOptions = {
  quality: QualityLevel
  reducedMotion: boolean
}

export class FxSystem {
  readonly group = new Group()
  private readonly baseMaterials: BaseMaterials
  private readonly scorchTexture = createScorchTexture()
  private readonly poolGeometries: BufferGeometry[] = []
  private readonly itemMaterials: MeshBasicMaterial[] = []
  private pools: PoolSet | null = null
  private quality: QualityLevel
  private reducedMotion: boolean
  private shakeAmplitude = 0
  private shakeClock = 0
  private randomState = 0x9e3779b9

  constructor(scene: Object3D, options: FxSystemOptions) {
    this.quality = options.quality
    this.reducedMotion = options.reducedMotion
    this.group.name = 'fx-system'
    scene.add(this.group)
    this.baseMaterials = {
      explosion: new MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.9, depthWrite: false }),
      debris: new MeshBasicMaterial({ color: '#ffb15c', transparent: true, opacity: 0.95 }),
      dust: new MeshBasicMaterial({ color: '#c8c2b8', transparent: true, opacity: 0.45, depthWrite: false }),
      muzzle: new MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.95, depthWrite: false }),
      tracer: new MeshBasicMaterial({ color: '#fff7cf', transparent: true, opacity: 0.85, depthWrite: false }),
      decal: new MeshBasicMaterial({ map: this.scorchTexture, transparent: true, opacity: 0.5, depthWrite: false }),
      ring: new MeshBasicMaterial({ color: '#ffb066', transparent: true, opacity: 0.85, depthWrite: false }),
    }
    this.rebuildPools()
  }

  get activeParticleCount(): number {
    if (!this.pools) return 0
    return this.allPools().reduce((total, pool) => total + pool.activeCount, 0)
  }

  get currentShakeAmplitude(): number {
    return this.reducedMotion ? 0 : this.shakeAmplitude
  }

  private allPools(): FxPool<FxItem>[] {
    if (!this.pools) return []
    return [
      this.pools.explosion,
      this.pools.debris,
      this.pools.dust,
      this.pools.muzzle,
      this.pools.tracer,
      this.pools.decal,
      this.pools.ring,
    ]
  }

  private nextRandom(): number {
    this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0
    return this.randomState / 4294967296
  }

  private rebuildPools(): void {
    this.clearPools()
    const high = this.quality === 'high'
    const shared = (geometry: BufferGeometry, kind: FxKind, material: MeshBasicMaterial, rotationX = 0): FxItem => {
      const itemMaterial = material.clone()
      const mesh = new Mesh(geometry, itemMaterial)
      mesh.name = `fx-${kind}`
      mesh.visible = false
      mesh.userData.role = 'fx'
      if (rotationX !== 0) mesh.rotation.x = rotationX
      this.group.add(mesh)
      this.itemMaterials.push(itemMaterial)
      return {
        kind,
        mesh,
        material: itemMaterial,
        active: false,
        age: 0,
        lifetime: 0,
        scaleFrom: 1,
        scaleTo: 1,
        opacityFrom: 1,
        opacityTo: 1,
        velocityX: 0,
        velocityY: 0,
        velocityZ: 0,
        gravity: 0,
        spinX: 0,
        spinY: 0,
      }
    }

    const explosionGeometry = new SphereGeometry(1, 8, 6)
    const debrisGeometry = new BoxGeometry(0.36, 0.36, 0.36)
    const dustGeometry = new SphereGeometry(1, 6, 4)
    const muzzleGeometry = new SphereGeometry(0.35, 5, 4)
    const tracerGeometry = new BoxGeometry(0.1, 0.1, 1)
    const decalGeometry = new PlaneGeometry(2, 2)
    const ringGeometry = new RingGeometry(0.8, 1, 22)
    this.poolGeometries.push(explosionGeometry, debrisGeometry, dustGeometry, muzzleGeometry, tracerGeometry, decalGeometry, ringGeometry)

    this.pools = {
      explosion: new FxPool(high ? 24 : 12, () => shared(explosionGeometry, 'explosion', this.baseMaterials.explosion)),
      debris: new FxPool(high ? 64 : 32, () => shared(debrisGeometry, 'debris', this.baseMaterials.debris)),
      dust: new FxPool(high ? 24 : 12, () => shared(dustGeometry, 'dust', this.baseMaterials.dust)),
      muzzle: new FxPool(high ? 16 : 8, () => shared(muzzleGeometry, 'muzzle', this.baseMaterials.muzzle)),
      tracer: new FxPool(high ? 32 : 16, () => shared(tracerGeometry, 'tracer', this.baseMaterials.tracer)),
      decal: new FxPool(high ? 80 : 40, () => shared(decalGeometry, 'decal', this.baseMaterials.decal, -Math.PI / 2)),
      ring: new FxPool(high ? 16 : 8, () => shared(ringGeometry, 'ring', this.baseMaterials.ring, -Math.PI / 2)),
    }
  }

  private clearPools(): void {
    if (this.pools) {
      for (const pool of this.allPools()) {
        pool.forEachActive((item) => {
          item.active = false
          item.mesh.visible = false
          pool.release(item)
        })
      }
    }
    this.pools = null
    this.group.clear()
    for (const material of this.itemMaterials) material.dispose()
    this.itemMaterials.length = 0
    for (const geometry of this.poolGeometries) geometry.dispose()
    this.poolGeometries.length = 0
  }

  reset(): void {
    if (this.pools) {
      for (const pool of this.allPools()) {
        pool.forEachActive((item) => {
          item.active = false
          item.mesh.visible = false
          pool.release(item)
        })
      }
    }
    for (const child of this.group.children) child.visible = false
    this.shakeAmplitude = 0
    this.shakeClock = 0
    this.randomState = 0x9e3779b9
  }

  setQuality(quality: QualityLevel): void {
    if (this.quality === quality) return
    this.quality = quality
    this.rebuildPools()
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion
    if (reducedMotion) this.shakeAmplitude = 0
  }

  handleEvents(events: SimEvent[], snapshot?: SimSnapshot): void {
    if (!this.pools) return
    for (const event of events) {
      if (event.type === 'shot-fired') {
        const isEnemy = event.weapon === 'enemy'
        this.spawn('muzzle', event.x, event.y, event.z, {
          scaleFrom: event.weapon === 'siege-rocket' ? 0.9 : 0.45,
          scaleTo: 0.05,
          lifetime: 0.09,
          opacityFrom: 0.95,
          opacityTo: 0,
        })
        this.spawn('tracer', event.x, event.y, event.z, {
          scaleFrom: isEnemy ? 0.35 : 0.5,
          scaleTo: 0.15,
          lifetime: 0.08,
          opacityFrom: 0.8,
          opacityTo: 0,
        })
      } else if (event.type === 'explosion') {
        this.spawnExplosion(event.x, event.y, event.z, event.radius)
        this.addDecal(event.x, event.z, Math.max(0.8, event.radius * 0.55))
        this.addShake(Math.min(0.6, 0.1 + event.radius * 0.05))
      } else if (event.type === 'enemy-killed') {
        this.spawnExplosion(event.x, 0.7, event.z, event.volatile ? 2.2 : 1.4)
        this.addShake(event.volatile ? 0.22 : 0.08)
      } else if (event.type === 'pickup-spawned') {
        this.spawn('ring', event.x, 0.12, event.z, {
          scaleFrom: 0.6,
          scaleTo: 1.5,
          lifetime: 0.55,
          opacityFrom: 0.85,
          opacityTo: 0,
        })
      } else if (event.type === 'pickup-collected') {
        const player = snapshot?.tanks.find((tank) => tank.role === 'player')
        if (player) {
          this.spawn('ring', player.x, 0.12, player.z, {
            scaleFrom: 0.7,
            scaleTo: 1.8,
            lifetime: 0.35,
            opacityFrom: 0.9,
            opacityTo: 0,
          })
        }
      } else if (event.type === 'tank-damaged') {
        const tank = snapshot?.tanks.find((candidate) => candidate.participantId === event.participantId)
        if (tank) {
          this.spawnDust(tank.x, 1.1, tank.z, 2)
          this.addShake(0.12)
        }
      } else if (event.type === 'tank-destroyed') {
        this.spawnExplosion(event.x, 1, event.z, 3.2)
        this.addDecal(event.x, event.z, 1.7)
        this.addShake(0.55)
      } else if (event.type === 'tank-respawned') {
        this.spawn('ring', event.x, 0.12, event.z, {
          scaleFrom: 0.5,
          scaleTo: 2.2,
          lifetime: 0.45,
          opacityFrom: 0.9,
          opacityTo: 0,
        })
      } else if (event.type === 'boss-staggered') {
        const boss = snapshot?.enemies.find((enemy) => enemy.id === event.id)
        if (boss) {
          this.spawnExplosion(boss.x, Math.min(boss.aimHeight * 0.5, 2.5), boss.z, 3)
          this.spawnDust(boss.x, 1.5, boss.z, 4)
          this.addShake(0.3)
        }
      } else if (event.type === 'prop-destroyed') {
        this.spawnDebris(event.x, 0.5, event.z, 4)
        this.spawnDust(event.x, 0.5, event.z, 2)
        this.addDecal(event.x, event.z, 0.9)
        this.addShake(0.08)
      } else if (event.type === 'building-collapsed') {
        const count = this.quality === 'high' ? 12 : 6
        this.spawnDebris(event.x, 3, event.z, count, 5)
        this.spawnDust(event.x, 2.2, event.z, this.quality === 'high' ? 8 : 4, 2.2)
        this.addDecal(event.x, event.z, 3.2)
        this.addShake(0.85)
      }
    }
  }

  update(dt: number): void {
    const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0
    if (!this.pools) return
    this.shakeClock += safeDt
    if (this.shakeAmplitude > 0) this.shakeAmplitude = Math.max(0, this.shakeAmplitude - safeDt * 1.4)
    for (const pool of this.allPools()) {
      pool.forEachActive((item) => {
        item.age += safeDt
        if (item.age >= item.lifetime) {
          item.active = false
          item.mesh.visible = false
          pool.release(item)
          return
        }
        const progress = item.lifetime > 0 ? Math.min(1, item.age / item.lifetime) : 1
        item.velocityY += item.gravity * safeDt
        item.mesh.position.x += item.velocityX * safeDt
        item.mesh.position.y += item.velocityY * safeDt
        item.mesh.position.z += item.velocityZ * safeDt
        item.mesh.rotation.x += item.spinX * safeDt
        item.mesh.rotation.y += item.spinY * safeDt
        const scale = item.scaleFrom + (item.scaleTo - item.scaleFrom) * progress
        item.mesh.scale.setScalar(Math.max(0.001, scale))
        item.material.opacity = item.opacityFrom + (item.opacityTo - item.opacityFrom) * progress
      })
    }
  }

  getShakeOffset(): { x: number; y: number; z: number } {
    if (this.reducedMotion || this.shakeAmplitude <= 0) return { x: 0, y: 0, z: 0 }
    const amplitude = this.shakeAmplitude * 0.35
    return {
      x: Math.sin(this.shakeClock * 83) * amplitude,
      y: Math.cos(this.shakeClock * 67) * amplitude * 0.6,
      z: 0,
    }
  }

  private addShake(amount: number): void {
    if (this.reducedMotion) return
    this.shakeAmplitude = Math.min(1.2, Math.max(this.shakeAmplitude, amount))
  }

  private spawn(
    kind: FxKind,
    x: number,
    y: number,
    z: number,
    options: {
      scaleFrom: number
      scaleTo: number
      lifetime: number
      opacityFrom: number
      opacityTo: number
      velocityX?: number
      velocityY?: number
      velocityZ?: number
      gravity?: number
      spinX?: number
      spinY?: number
      rotationZ?: number
    },
  ): void {
    if (!this.pools) return
    const pool = this.pools[kind]
    const item = pool.acquire()
    if (!item) return
    item.active = true
    item.age = 0
    item.lifetime = options.lifetime
    item.scaleFrom = options.scaleFrom
    item.scaleTo = options.scaleTo
    item.opacityFrom = options.opacityFrom
    item.opacityTo = options.opacityTo
    item.velocityX = options.velocityX ?? 0
    item.velocityY = options.velocityY ?? 0
    item.velocityZ = options.velocityZ ?? 0
    item.gravity = options.gravity ?? 0
    item.spinX = options.spinX ?? 0
    item.spinY = options.spinY ?? 0
    item.mesh.position.set(x, y, z)
    item.mesh.scale.setScalar(Math.max(0.001, options.scaleFrom))
    if (kind !== 'decal' && kind !== 'ring') item.mesh.rotation.set(0, 0, 0)
    if (kind === 'decal') item.mesh.rotation.z = options.rotationZ ?? 0
    item.material.opacity = options.opacityFrom
    item.mesh.visible = true
  }

  private spawnExplosion(x: number, y: number, z: number, radius: number): void {
    this.spawn('explosion', x, y, z, {
      scaleFrom: Math.max(0.35, radius * 0.35),
      scaleTo: Math.max(0.8, radius * 1.15),
      lifetime: 0.24,
      opacityFrom: 0.9,
      opacityTo: 0,
    })
    this.spawnDebris(x, y, z, this.quality === 'high' ? 6 : 3, Math.max(2.5, radius))
    this.spawnDust(x, Math.max(0.5, y), z, this.quality === 'high' ? 5 : 2, Math.max(0.8, radius * 0.4))
  }

  private spawnDebris(x: number, y: number, z: number, count: number, speed = 3): void {
    for (let index = 0; index < count; index += 1) {
      const angle = this.nextRandom() * Math.PI * 2
      const magnitude = speed * (0.45 + this.nextRandom() * 0.85)
      this.spawn('debris', x, y, z, {
        scaleFrom: 0.7 + this.nextRandom() * 0.7,
        scaleTo: 0.2,
        lifetime: 1.1 + this.nextRandom() * 0.8,
        opacityFrom: 0.95,
        opacityTo: 0.25,
        velocityX: Math.cos(angle) * magnitude,
        velocityY: 2.2 + this.nextRandom() * 2.8,
        velocityZ: Math.sin(angle) * magnitude,
        gravity: -11,
        spinX: (this.nextRandom() - 0.5) * 12,
        spinY: (this.nextRandom() - 0.5) * 12,
      })
    }
  }

  private spawnDust(x: number, y: number, z: number, count: number, scale = 1.2): void {
    for (let index = 0; index < count; index += 1) {
      const angle = this.nextRandom() * Math.PI * 2
      const drift = 0.5 + this.nextRandom() * 0.9
      this.spawn('dust', x + Math.cos(angle) * 0.35, y, z + Math.sin(angle) * 0.35, {
        scaleFrom: 0.45 * scale,
        scaleTo: 1.35 * scale,
        lifetime: 0.55 + this.nextRandom() * 0.4,
        opacityFrom: 0.5,
        opacityTo: 0,
        velocityX: Math.cos(angle) * drift,
        velocityY: 0.45 + this.nextRandom() * 0.5,
        velocityZ: Math.sin(angle) * drift,
      })
    }
  }

  private addDecal(x: number, z: number, radius: number): void {
    const scale = radius * 1.2
    this.spawn('decal', x, 0.045, z, {
      scaleFrom: scale,
      scaleTo: scale,
      lifetime: 12,
      opacityFrom: 0.68,
      opacityTo: 0.22,
      rotationZ: this.nextRandom() * Math.PI * 2,
    })
  }

  dispose(): void {
    this.clearPools()
    this.group.removeFromParent()
    for (const material of Object.values(this.baseMaterials)) material.dispose()
    this.scorchTexture.dispose()
  }
}
