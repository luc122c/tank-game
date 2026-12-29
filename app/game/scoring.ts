import { SCORE_VALUES } from './config'

export function scoreForEnemyKill(enemy: { volatile: boolean }): number {
  return enemy.volatile ? SCORE_VALUES.volatileKill : SCORE_VALUES.droneKill
}

export function scoreForPropDestruction(): number {
  return SCORE_VALUES.propDestroyed
}

export function scoreForHeroBuildingCollapse(): number {
  return SCORE_VALUES.heroBuildingCollapsed
}

export function scoreForBossDefeat(bossKind: 'mini-boss' | 'boss'): number {
  return bossKind === 'mini-boss' ? SCORE_VALUES.miniBossDefeated : SCORE_VALUES.bossDefeated
}

export function timeBonusFor(timerTicks: number): number {
  return Math.floor(Math.max(0, timerTicks) / 60) * SCORE_VALUES.timeBonusPerSecond
}

export function phaseClearBonus(isFinalPhase: boolean): number {
  return isFinalPhase ? 0 : SCORE_VALUES.phaseClear
}

export function winBonus(): number {
  return SCORE_VALUES.winBonus
}
