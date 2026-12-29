import { DoubleSide, MeshBasicMaterial, MeshStandardMaterial } from 'three/webgpu'

export type GameMaterials = {
  playerHull: MeshStandardMaterial
  playerAccent: MeshStandardMaterial
  allyHull: MeshStandardMaterial
  allyAccents: MeshStandardMaterial[]
  track: MeshStandardMaterial
  enemyRed: MeshStandardMaterial
  enemyPurple: MeshStandardMaterial
  enemyDark: MeshStandardMaterial
  cityConcrete: MeshStandardMaterial
  cityFacade: MeshStandardMaterial
  roadAsphalt: MeshStandardMaterial
  roadAccent: MeshStandardMaterial
  buildingConcrete: MeshStandardMaterial
  buildingFacade: MeshStandardMaterial
  prop: MeshStandardMaterial
  pickupRotary: MeshStandardMaterial
  pickupSiege: MeshStandardMaterial
  pickupShell: MeshStandardMaterial
  projectilePlayer: MeshBasicMaterial
  projectileEnemy: MeshBasicMaterial
  hazard: MeshBasicMaterial
  lockMarker: MeshBasicMaterial
  corridor: MeshBasicMaterial
  skyColor: string
  fogColor: string
}

export const GAME_COLORS = {
  sky: '#79b8e8',
  fog: '#e8b58f',
  playerHull: '#ff8008',
  playerAccent: '#f5f5f5',
  allyHull: '#3d5265',
  allyAccents: ['#8fd3ff', '#b7f0a8', '#ffc7ec'] as const,
  enemyRed: '#ff4d4d',
  enemyPurple: '#8e4dff',
  enemyDark: '#2b2f3a',
  cityConcrete: '#8896a6',
  cityFacade: '#5b6b7d',
  roadAsphalt: '#3c434d',
  roadAccent: '#e0a43a',
} as const

function standard(color: string, role: string, extra: Partial<{ emissive: string; emissiveIntensity: number; roughness: number; metalness: number }> = {}): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: extra.roughness ?? 0.72,
    metalness: extra.metalness ?? 0.08,
    emissive: extra.emissive ?? '#000000',
    emissiveIntensity: extra.emissiveIntensity ?? 0,
  })
  material.name = role
  material.userData.role = role
  return material
}

export function createMaterials(): GameMaterials {
  const playerHull = standard(GAME_COLORS.playerHull, 'player-hull', { roughness: 0.5, metalness: 0.2 })
  const playerAccent = standard(GAME_COLORS.playerAccent, 'player-accent', { roughness: 0.45 })
  playerAccent.userData.accentId = 'player-accent'
  const allyHull = standard(GAME_COLORS.allyHull, 'ally-hull', { roughness: 0.55, metalness: 0.25 })
  const allyAccents = GAME_COLORS.allyAccents.map((color, index) => {
    const material = standard(color, `ally-accent-${index}`, { roughness: 0.45 })
    material.userData.accentId = `ally-${index}`
    return material
  })
  const enemyRed = standard(GAME_COLORS.enemyRed, 'enemy-red', { emissive: '#7a1010', emissiveIntensity: 0.6 })
  const enemyPurple = standard(GAME_COLORS.enemyPurple, 'enemy-purple', { emissive: '#32106f', emissiveIntensity: 0.55 })
  const enemyDark = standard(GAME_COLORS.enemyDark, 'enemy-dark', { roughness: 0.65, metalness: 0.35 })
  const cityConcrete = standard(GAME_COLORS.cityConcrete, 'city-concrete', { roughness: 0.9 })
  const cityFacade = standard(GAME_COLORS.cityFacade, 'city-facade', { roughness: 0.85 })
  const roadAsphalt = standard(GAME_COLORS.roadAsphalt, 'road-asphalt', { roughness: 0.95 })
  const roadAccent = standard(GAME_COLORS.roadAccent, 'road-accent', { roughness: 0.7 })
  const pickupRotary = standard('#ffd45c', 'pickup-rotary', { emissive: '#8a5a00', emissiveIntensity: 0.65 })
  const pickupSiege = standard('#ff8a4c', 'pickup-siege', { emissive: '#7a2a00', emissiveIntensity: 0.65 })
  const pickupShell = new MeshStandardMaterial({
    color: '#ffb066',
    transparent: true,
    opacity: 0.03,
    roughness: 0.1,
    metalness: 0.1,
    depthWrite: false,
  })
  pickupShell.name = 'pickup-shell'
  pickupShell.userData.role = 'pickup-shell'
  const prop = standard('#9b7b5a', 'prop', { roughness: 0.8 })

  const hazard = new MeshBasicMaterial({ color: '#ff4d4d', transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false })
  hazard.name = 'hazard'
  const lockMarker = new MeshBasicMaterial({ color: '#ffb066', transparent: true, opacity: 0.9, depthTest: false })
  lockMarker.name = 'lock-marker'
  const corridor = new MeshBasicMaterial({ color: '#ff8008', transparent: true, opacity: 0.12, side: DoubleSide, depthWrite: false })
  corridor.name = 'corridor-guide'
  const projectilePlayer = new MeshBasicMaterial({ color: '#fff2a8' })
  const projectileEnemy = new MeshBasicMaterial({ color: '#ff7a7a' })

  return {
    playerHull,
    playerAccent,
    allyHull,
    allyAccents,
    track: enemyDark,
    enemyRed,
    enemyPurple,
    enemyDark,
    cityConcrete,
    cityFacade,
    roadAsphalt,
    roadAccent,
    buildingConcrete: cityConcrete,
    buildingFacade: cityFacade,
    prop,
    pickupRotary,
    pickupSiege,
    pickupShell,
    projectilePlayer,
    projectileEnemy,
    hazard,
    lockMarker,
    corridor,
    skyColor: GAME_COLORS.sky,
    fogColor: GAME_COLORS.fog,
  }
}

export function disposeMaterials(materials: GameMaterials): void {
  const seen = new Set<{ dispose(): void }>()
  const disposeOne = (candidate: unknown) => {
    if (candidate && typeof candidate === 'object' && 'dispose' in candidate && typeof (candidate as { dispose?: unknown }).dispose === 'function') {
      const disposable = candidate as { dispose(): void }
      if (!seen.has(disposable)) {
        seen.add(disposable)
        disposable.dispose()
      }
    }
  }
  for (const value of Object.values(materials)) {
    if (Array.isArray(value)) {
      for (const entry of value) disposeOne(entry)
    } else {
      disposeOne(value)
    }
  }
}
