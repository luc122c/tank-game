<script setup lang="ts">
import { GUIDE_MODEL_IDS } from '~/data/modelGuide'
</script>

<template>
  <section class="how-to-play">
    <h1>How to play</h1>
    <p>You command one tank alongside three AI wingmen (Alpha, Bravo and Charlie) in a four-tank squad. Clear one run of three phases in a compact city arena: destroy 100 robots, defeat the mini-boss, then defeat the boss before each phase timer runs out.</p>

    <h2>Controls</h2>
    <div class="table-wrap">
      <table class="control-table">
        <thead>
          <tr>
            <th scope="col">Action</th>
            <th scope="col">Keyboard</th>
            <th scope="col">Gamepad</th>
            <th scope="col">Touch</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Forward</th>
            <td>W or Up arrow</td>
            <td>Left stick up or D-pad up</td>
            <td>Up on the left D-pad</td>
          </tr>
          <tr>
            <th scope="row">Reverse</th>
            <td>S or Down arrow</td>
            <td>Left stick down or D-pad down</td>
            <td>Down on the left D-pad</td>
          </tr>
          <tr>
            <th scope="row">Left</th>
            <td>A or Left arrow</td>
            <td>Left stick left or D-pad left</td>
            <td>Left on the left D-pad</td>
          </tr>
          <tr>
            <th scope="row">Right</th>
            <td>D or Right arrow</td>
            <td>Left stick right or D-pad right</td>
            <td>Right on the left D-pad</td>
          </tr>
          <tr>
            <th scope="row">Fire</th>
            <td>Space or J, or hold the mouse button</td>
            <td>A button or right trigger</td>
            <td>Large Fire button on the right</td>
          </tr>
          <tr>
            <th scope="row">Pause</th>
            <td>Esc or P</td>
            <td>Start or Menu</td>
            <td>Small pause button</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>Forward and Reverse drive along the hull. Left and Right steer the tank hull, and the camera follows behind it. There is no strafing.</p>

    <h2>Aiming and firing</h2>
    <p>The cannon auto-locks onto enemies in a narrow central field in front of your tank. Steer the hull to bring a robot into the central field; the turret handles vertical aim automatically, including targets on rooftops and tall bosses. Hold Fire to shoot at the current weapon's cadence.</p>

    <h2>Weapons and pickups</h2>
    <p>Every tank starts with an unlimited Cannon. Drive over a pickup to equip a Rotary or Siege Rocket, or to add ammo to the same special weapon. Pickups also restore a little health. Only your tank collects pickups; the AI wingmen stay on their Cannons.</p>
    <p>Your three AI wingmen — Alpha, Bravo and Charlie — steer, auto-lock and fire on their own side of the fight. They count toward every phase objective and respawn after 5 seconds without costing you time.</p>

    <h2>Enemy and pickup field guide</h2>
    <p>Select a model to inspect every enemy, boss and pickup you will meet in a run.</p>
    <ClientOnly>
      <GameModelViewer :model-ids="GUIDE_MODEL_IDS" label="Enemy and pickup field guide" />
      <template #fallback>
        <p class="muted" role="status">Loading 3D field guide…</p>
      </template>
    </ClientOnly>

    <h2>Health and respawn</h2>
    <p>Every tank has 100 HP and a short invulnerability window after taking a hit. If your tank is destroyed, it respawns after 2 seconds, costs 5 seconds on the current phase timer and loses any special weapon. A downed wingman returns after 5 seconds with no timer penalty.</p>

    <h2>Phases</h2>
    <ol>
      <li><strong>Swarm:</strong> destroy 100 robots before the 90-second timer ends. Clear the swarm to earn a time bonus.</li>
      <li><strong>Mini-boss:</strong> defeat the construction walker before the 60-second timer ends.</li>
      <li><strong>Boss:</strong> defeat the gantry walker before the 90-second timer ends.</li>
    </ol>
    <p>Every phase opens with a short, unskippable title card. When a phase is cleared, all four tanks are repaired and reset to their starting positions. Use the Pause menu to resume, restart, change settings or quit.</p>

    <p><NuxtLink to="/play">Play now</NuxtLink></p>
  </section>
</template>

<style lang="scss" scoped>
.table-wrap {
  overflow-x: auto;
  margin-bottom: 1rem;
}

.control-table {
  width: 100%;
  border-collapse: collapse;
  background: var(--bg-raised);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;

  th,
  td {
    padding: 0.65rem 0.8rem;
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
  }

  thead th {
    color: var(--accent-strong);
    font-size: 0.9rem;
  }

  tbody th {
    white-space: nowrap;
  }

  tr:last-child {
    th,
    td {
      border-bottom: 0;
    }
  }
}
</style>
