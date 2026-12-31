<script setup lang="ts">
import { CREDITS } from '~/data/credits'
import { groupCredits } from '~/utils/credits'
import { useAnalytics } from '~/utils/analytics'

const groups = groupCredits(CREDITS)
const analytics = useAnalytics()

onMounted(() => {
  analytics.track('credits_viewed')
})
</script>

<template>
  <section class="credits-page">
    <h1>Credits</h1>
    <p>Libraries, original work and assets used by this game, with their licences and full licence texts. Third-party material is listed with its creator, source and licence.</p>
    <p>The game code is MIT licensed, original assets are CC BY 4.0, and third-party assets are CC0, CC BY 4.0 or CC BY 3.0 only. Licence texts and third-party notices are published with the shipped assets.</p>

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
  </section>
</template>

<style lang="scss" scoped>
.credit-group {
  margin-top: 2.25rem;
}

.credit-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.85rem;
}

.credit-entry {
  h3 {
    margin: 0 0 0.25rem;
    font-size: 1.15rem;
  }

  p {
    margin: 0 0 0.35rem;
  }
}

.credit-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem 0.85rem;
  color: var(--ink-muted);
  font-size: 0.92rem;
}
</style>
