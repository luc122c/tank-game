<script setup lang="ts">
import { CREDITS } from '~/data/credits'
import { groupCredits } from '~/utils/credits'

const groups = groupCredits(CREDITS)
</script>

<template>
  <section class="credits-page">
    <h1>Credits</h1>
    <p>Libraries, original work and assets used by this game. Third-party material is listed with its creator, source and licence.</p>

    <section v-for="group in groups" :key="group.category" class="credit-group">
      <h2>{{ group.label }}</h2>
      <p v-if="group.entries.length === 0" class="muted">None yet</p>
      <ul v-else class="credit-list">
        <li v-for="entry in group.entries" :key="entry.id" class="card credit-entry">
          <h3>{{ entry.title }}</h3>
          <p v-if="entry.creator" class="credit-creator">By {{ entry.creator }}</p>
          <p v-if="entry.changes" class="credit-changes">{{ entry.changes }}</p>
          <p v-if="entry.attributionText" class="credit-attribution">{{ entry.attributionText }}</p>
          <p class="credit-meta">
            <span class="badge">{{ entry.licence }}</span>
            <span v-if="entry.version" class="badge badge--muted">{{ entry.version }}</span>
            <span v-if="entry.buildOnly" class="badge badge--muted">Build only</span>
            <a v-if="entry.licenceUrl" :href="entry.licenceUrl" target="_blank" rel="noopener noreferrer">Licence</a>
            <a v-if="entry.sourceUrl" :href="entry.sourceUrl" target="_blank" rel="noopener noreferrer">Source</a>
            <a v-if="entry.localPath" :href="`/${entry.localPath}`">Local file</a>
          </p>
        </li>
      </ul>
    </section>
  </section>
</template>
