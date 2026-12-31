<script setup lang="ts">
import AvatarView from '~/components/game/AvatarView.vue'
import type { HudSnapshot, WeaponId } from '~/game/types'
import type { AvatarSelection } from '~/types/persistence'

const props = defineProps<{
  hud: HudSnapshot
  profileName: string
  avatar: AvatarSelection
  onPause: () => void
}>()

const timerLabel = computed(() => {
  const totalSeconds = Math.max(0, Math.ceil(props.hud.timerTicks / 60))
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
})

const hpPercent = computed(() => {
  const max = Math.max(1, props.hud.tankMaxHp)
  return Math.max(0, Math.min(100, Math.round((props.hud.tankHp / max) * 100)))
})

const bossPercent = computed(() => {
  if (props.hud.bossHp === null || props.hud.bossMaxHp === null) return 0
  const max = Math.max(1, props.hud.bossMaxHp)
  return Math.max(0, Math.min(100, Math.round((props.hud.bossHp / max) * 100)))
})

function weaponLabel(weapon: WeaponId): string {
  if (weapon === 'siege-rocket') return 'Siege Rocket'
  if (weapon === 'rotary') return 'Rotary'
  return 'Cannon'
}

function allyPercent(hp: number, maxHp: number): number {
  return Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)))
}

function respawnSeconds(respawnTicks: number): number {
  return Math.max(1, Math.ceil(respawnTicks / 60))
}
</script>

<template>
  <div class="game-hud" aria-label="Game HUD">
    <div class="hud-top">
      <div class="hud-score" aria-label="Score">Score {{ hud.score }}</div>
      <div class="hud-timer" aria-label="Time remaining">{{ timerLabel }}</div>
      <div class="hud-phase" aria-label="Phase">{{ hud.phaseLabel }}</div>
      <div v-if="hud.phaseKind === 'swarm' && hud.quotaRemaining !== null" class="hud-quota" aria-label="Robots left">
        Robots left {{ hud.quotaRemaining }}
      </div>
      <div v-if="hud.bossHp !== null && hud.bossMaxHp !== null" class="hud-boss" aria-label="Boss health">
        <span>Boss {{ hud.bossHp }} / {{ hud.bossMaxHp }}</span>
        <div
          class="bar bar--boss"
          role="progressbar"
          aria-label="Boss health bar"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="bossPercent"
        >
          <span class="bar__fill" :style="{ transform: `scaleX(${bossPercent / 100})` }" />
        </div>
      </div>
      <button type="button" class="button button--secondary hud-pause" aria-label="Pause" @click="onPause">Pause</button>
    </div>

    <div class="hud-bottom">
      <div class="hud-player">
        <AvatarView :avatar="avatar" :size="36" />
        <span class="hud-callsign">{{ profileName }}</span>
        <div
          class="bar bar--hp"
          role="progressbar"
          aria-label="Tank health"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="hpPercent"
        >
          <span class="bar__fill" :style="{ transform: `scaleX(${hpPercent / 100})` }" />
        </div>
        <span class="hud-hp-text">HP {{ hud.tankHp }} / {{ hud.tankMaxHp }}</span>
        <span class="hud-weapon">{{ weaponLabel(hud.weapon) }}</span>
        <span class="hud-ammo">{{ hud.ammo === null ? '∞' : hud.ammo }}</span>
      </div>
      <ul class="hud-allies" aria-label="Wingmen">
        <li
          v-for="ally in hud.allies"
          :key="ally.participantId"
          class="ally-chip"
          :class="{ 'ally-chip--down': !ally.alive || ally.respawnTicks > 0 }"
        >
          <span class="ally-name">{{ ally.name }}</span>
          <template v-if="!ally.alive || ally.respawnTicks > 0">
            <span class="ally-respawn">Respawning {{ respawnSeconds(ally.respawnTicks) }}s</span>
          </template>
          <template v-else>
            <div
              class="bar bar--ally"
              role="progressbar"
              :aria-label="`${ally.name} HP`"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-valuenow="allyPercent(ally.hp, ally.maxHp)"
            >
              <span class="bar__fill" :style="{ transform: `scaleX(${allyPercent(ally.hp, ally.maxHp) / 100})` }" />
            </div>
            <span class="ally-hp">{{ ally.hp }}</span>
          </template>
        </li>
      </ul>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.game-hud {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
  color: var(--color-text);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.65);
}

.hud-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  padding: calc(0.6rem + env(safe-area-inset-top)) calc(0.8rem + env(safe-area-inset-right)) 0.6rem calc(0.8rem + env(safe-area-inset-left));
  background: linear-gradient(180deg, rgba(var(--color-black-rgb), 0.72), rgba(var(--color-black-rgb), 0));
}

.hud-score,
.hud-phase,
.hud-quota,
.hud-boss {
  background: rgba(var(--color-panel-rgb), 0.68);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 8px;
  padding: 0.3rem 0.65rem;
  font-weight: 700;
  font-size: clamp(0.78rem, 0.7rem + 0.35vw, 1rem);
}

.hud-timer {
  font-size: clamp(1.2rem, 1rem + 1.2vw, 2.1rem);
  font-weight: 800;
  letter-spacing: 0.04em;
  background: rgba(var(--color-panel-rgb), 0.78);
  border: 1px solid var(--accent);
  border-radius: 8px;
  padding: 0.1rem 0.75rem;
  font-variant-numeric: tabular-nums;
}

.hud-boss {
  flex: 1 1 12rem;
  max-width: 22rem;

  > span {
    display: block;
    margin-bottom: 0.2rem;
  }
}

.hud-pause {
  pointer-events: auto;
  margin-left: auto;
  min-height: 2.2rem;
  padding: 0.3rem 0.8rem;
}

.hud-bottom {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: flex-end;
  gap: 0.5rem 1rem;
  padding: 0.6rem calc(0.8rem + env(safe-area-inset-right)) calc(0.6rem + env(safe-area-inset-bottom)) calc(12rem + env(safe-area-inset-left));
  background: linear-gradient(0deg, rgba(var(--color-black-rgb), 0.72), rgba(var(--color-black-rgb), 0));
}

.hud-player {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem 0.6rem;
  background: rgba(var(--color-panel-rgb), 0.74);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 10px;
  padding: 0.45rem 0.7rem;
  font-size: 0.9rem;
  font-weight: 700;
}

.hud-callsign {
  min-width: 4ch;
}

.hud-weapon {
  color: var(--accent-strong);
}

.hud-ammo {
  font-variant-numeric: tabular-nums;
}

.hud-allies {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
}

.ally-chip {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: rgba(var(--color-panel-rgb), 0.74);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  padding: 0.25rem 0.6rem;
  font-size: 0.78rem;
  font-weight: 700;

  &--down {
    border-color: #ff8a4c;
    color: #ffd2b8;
  }
}

.ally-name {
  color: var(--accent-strong);
}

.ally-respawn {
  font-variant-numeric: tabular-nums;
}

.bar {
  position: relative;
  height: 0.55rem;
  min-width: 4.5rem;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);

  &--boss {
    min-width: 10rem;
    width: 100%;
  }

  &--hp {
    flex: 1 1 7rem;
    min-width: 6rem;
  }

  &--ally {
    min-width: 3.5rem;
    height: 0.45rem;
  }

  &__fill {
    display: block;
    height: 100%;
    width: 100%;
    transform-origin: left center;
    background: var(--accent);
    border-radius: inherit;
    transition: transform 120ms linear;
  }

  &--boss &__fill {
    background: #ff6b6b;
  }

  &--ally &__fill {
    background: #9bd4f5;
  }
}
</style>
