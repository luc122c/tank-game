<script setup lang="ts">
import { computed } from 'vue'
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
          <span class="bar__fill" :style="{ width: `${bossPercent}%` }" />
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
          <span class="bar__fill" :style="{ width: `${hpPercent}%` }" />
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
              <span class="bar__fill" :style="{ width: `${allyPercent(ally.hp, ally.maxHp)}%` }" />
            </div>
            <span class="ally-hp">{{ ally.hp }}</span>
          </template>
        </li>
      </ul>
    </div>
  </div>
</template>
