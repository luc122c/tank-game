<script setup lang="ts">
import { CREDITS } from '~/data/credits'
import { groupCredits } from '~/utils/credits'

const groups = groupCredits(CREDITS)
</script>

<template>
  <section class="licences-page">
    <h1>Licences</h1>
    <p>The game code is MIT licensed, original assets are CC BY 4.0, and third-party assets are CC0, CC BY 4.0 or CC BY 3.0 only. Full licence texts and third-party notices are published with the shipped assets.</p>

    <section class="credit-group" aria-labelledby="licence-texts-title">
      <h2 id="licence-texts-title">Licence texts</h2>
      <ul class="licence-files">
        <li><a href="/licenses/MIT.txt">MIT License</a></li>
        <li><a href="/licenses/Apache-2.0.txt">Apache License 2.0</a></li>
        <li><a href="/licenses/CC0-1.0.txt">CC0 1.0 Universal</a></li>
        <li><a href="/licenses/CC-BY-4.0.txt">CC BY 4.0</a></li>
        <li><a href="/licenses/CC-BY-3.0.txt">CC BY 3.0</a></li>
        <li><a href="/licenses/THIRD-PARTY-NOTICES.md">Third-party notices</a></li>
      </ul>
    </section>

    <section v-for="group in groups" :key="group.category" class="credit-group">
      <h2>{{ group.label }}</h2>
      <p v-if="group.entries.length === 0" class="muted">None yet</p>
      <ul v-else class="credit-list">
        <li v-for="entry in group.entries" :key="entry.id" class="card credit-entry">
          <h3>{{ entry.title }}</h3>
          <p class="credit-meta">
            <span class="badge">{{ entry.licence }}</span>
            <span v-if="entry.version" class="badge badge--muted">{{ entry.version }}</span>
            <span v-if="entry.buildOnly" class="badge badge--muted">Build only</span>
            <a v-if="entry.licenceUrl" :href="entry.licenceUrl" target="_blank" rel="noopener noreferrer">Licence text</a>
            <a v-if="entry.sourceUrl" :href="entry.sourceUrl" target="_blank" rel="noopener noreferrer">Source</a>
          </p>
          <p v-if="entry.creator" class="credit-creator">By {{ entry.creator }}</p>
          <p v-if="entry.changes" class="credit-changes">Changes: {{ entry.changes }}</p>
          <p v-if="entry.attributionText" class="credit-attribution">{{ entry.attributionText }}</p>
        </li>
      </ul>
    </section>
  </section>
</template>
