export type ModelCategory = 'squad' | 'enemy' | 'boss' | 'pickup' | 'projectile' | 'city'

export const MODEL_CATEGORY_GROUPS: Record<ModelCategory, string> = {
  squad: 'Tanks',
  enemy: 'Enemies',
  boss: 'Bosses',
  pickup: 'Pickups',
  projectile: 'Projectiles',
  city: 'Scenery',
}

export type ShowcaseModelEntry = {
  id: string
  name: string
  category: ModelCategory
  categoryLabel: string
  description: string
  animation?: 'skitter' | 'perch'
}

export const MODEL_GUIDE: ShowcaseModelEntry[] = [
  {
    id: 'player-tank',
    name: 'Player tank',
    category: 'squad',
    categoryLabel: 'Squad',
    description: 'Your orange tank and squad leader. It starts with the unlimited Cannon, and only you can collect pickups.',
  },
  {
    id: 'wingman-tank',
    name: 'Wingman tank',
    category: 'squad',
    categoryLabel: 'Squad',
    description: 'Alpha, Bravo and Charlie drive these dark tanks with pastel stripes and roof markers. They use Cannon only and respawn after 5 seconds.',
  },
  {
    id: 'skitter',
    name: 'Skitter',
    category: 'enemy',
    categoryLabel: 'Swarm enemy',
    description: 'A six-legged crawler robot. It scuttles toward the nearest tank and deals contact damage.',
    animation: 'skitter',
  },
  {
    id: 'skitter-volatile',
    name: 'Volatile Skitter',
    category: 'enemy',
    categoryLabel: 'Swarm enemy',
    description: 'Red-accented unstable crawler. When destroyed it explodes and chains damage to nearby robots.',
    animation: 'skitter',
  },
  {
    id: 'perch',
    name: 'Perch',
    category: 'enemy',
    categoryLabel: 'Swarm enemy',
    description: 'A hovering sentry drone. It keeps to the edge of the arena and fires slow projectiles at the nearest tank.',
    animation: 'perch',
  },
  {
    id: 'perch-volatile',
    name: 'Volatile Perch',
    category: 'enemy',
    categoryLabel: 'Swarm enemy',
    description: 'Red-accented unstable sentry drone. When destroyed it explodes and chains damage to nearby robots.',
    animation: 'perch',
  },
  {
    id: 'mini-boss',
    name: 'Construction walker',
    category: 'boss',
    categoryLabel: 'Mini-boss',
    description: 'The mini-boss: a heavy crane walker that stomps, sweeps and drops rubble. Defeating it collapses a hero building.',
  },
  {
    id: 'boss',
    name: 'Gantry walker',
    category: 'boss',
    categoryLabel: 'Boss',
    description: 'The final boss: an open-frame gantry walker with an exposed reactor core and wrecking ball that slams, barrages and sweeps. It enrages at half HP.',
  },
  {
    id: 'pickup-rotary',
    name: 'Rotary pickup',
    category: 'pickup',
    categoryLabel: 'Pickup',
    description: 'A yellow gatling-gun pickup. Drive over it to equip 150 rounds of fast-firing Rotary cannon; it also restores health.',
  },
  {
    id: 'pickup-siege-rocket',
    name: 'Siege Rocket pickup',
    category: 'pickup',
    categoryLabel: 'Pickup',
    description: 'An orange rocket pickup. Drive over it to equip 3 splash-damage Siege Rockets with stagger; it also restores health.',
  },
  {
    id: 'projectile-cannon',
    name: 'Cannon shot',
    category: 'projectile',
    categoryLabel: 'Projectile',
    description: 'Standard unlimited Cannon shell fired by every squad tank.',
  },
  {
    id: 'projectile-rotary',
    name: 'Rotary shot',
    category: 'projectile',
    categoryLabel: 'Projectile',
    description: 'Fast, lower-damage round fired by the Rotary cannon.',
  },
  {
    id: 'projectile-siege-rocket',
    name: 'Siege Rocket',
    category: 'projectile',
    categoryLabel: 'Projectile',
    description: 'Explosive rocket with splash damage and boss stagger.',
  },
  {
    id: 'projectile-enemy',
    name: 'Enemy shot',
    category: 'projectile',
    categoryLabel: 'Projectile',
    description: 'Red projectile fired by Perch sentries and enemy attacks.',
  },
  {
    id: 'hero-building',
    name: 'Hero building',
    category: 'city',
    categoryLabel: 'Destructible',
    description: 'Edge tower that collapses on a phase trigger or damage threshold, adding 200 points.',
  },
  {
    id: 'prop-barrier',
    name: 'Barrier',
    category: 'city',
    categoryLabel: 'Street prop',
    description: 'Destructible road barrier worth 5 points.',
  },
  {
    id: 'prop-crate',
    name: 'Crate',
    category: 'city',
    categoryLabel: 'Street prop',
    description: 'Destructible crate prop worth 5 points.',
  },
  {
    id: 'prop-sign',
    name: 'Sign',
    category: 'city',
    categoryLabel: 'Street prop',
    description: 'Destructible street sign prop worth 5 points.',
  },
  {
    id: 'prop-vehicle',
    name: 'Vehicle',
    category: 'city',
    categoryLabel: 'Street prop',
    description: 'Destructible parked vehicle prop worth 5 points.',
  },
]

export const GUIDE_MODEL_IDS = [
  'player-tank',
  'wingman-tank',
  'skitter',
  'skitter-volatile',
  'perch',
  'perch-volatile',
  'mini-boss',
  'boss',
  'pickup-rotary',
  'pickup-siege-rocket',
] as const

export const SHOWCASE_MODEL_IDS = MODEL_GUIDE.map((entry) => entry.id)

export function getModelGuideEntry(id: string): ShowcaseModelEntry | undefined {
  return MODEL_GUIDE.find((entry) => entry.id === id)
}
