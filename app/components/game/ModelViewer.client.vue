<script setup lang="ts">
import { GUIDE_MODEL_IDS, MODEL_CATEGORY_GROUPS, getModelGuideEntry } from '~/data/modelGuide'
import type { ModelCategory, ShowcaseModelEntry } from '~/data/modelGuide'
import type { ModelViewerScene } from '~/game/render/modelViewerScene'

const props = defineProps<{
  modelIds?: readonly string[]
  initialId?: string
  label?: string
  wireframeToggle?: boolean
  groupTabs?: boolean
}>()

const entries = computed<ShowcaseModelEntry[]>(() => {
  const ids = props.modelIds?.length ? props.modelIds : GUIDE_MODEL_IDS
  return ids.flatMap((id) => {
    const entry = getModelGuideEntry(id)
    return entry ? [entry] : []
  })
})

const selectedId = ref(
  props.initialId && entries.value.some((entry) => entry.id === props.initialId)
    ? props.initialId
    : (entries.value[0]?.id ?? ''),
)
const active = computed(() => entries.value.find((entry) => entry.id === selectedId.value) ?? entries.value[0])
const groupedEntries = computed(() => {
  const groups: { category: ModelCategory; label: string; entries: ShowcaseModelEntry[] }[] = []
  for (const entry of entries.value) {
    let group = groups.find((candidate) => candidate.category === entry.category)
    if (!group) {
      group = {
        category: entry.category,
        label: MODEL_CATEGORY_GROUPS[entry.category] ?? entry.categoryLabel,
        entries: [],
      }
      groups.push(group)
    }
    group.entries.push(entry)
  }
  return groups
})
const canvasRef = ref<HTMLCanvasElement | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const wireframe = ref(false)

let viewer: ModelViewerScene | null = null
let disposed = false
let selectionVersion = 0

function supports3d(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  if (typeof navigator !== 'undefined' && 'gpu' in navigator) return true
  try {
    const probe = document.createElement('canvas')
    return Boolean(probe.getContext('webgl2'))
  } catch {
    return false
  }
}

function toggleWireframe(): void {
  wireframe.value = !wireframe.value
  viewer?.setWireframe(wireframe.value)
}

function selectModel(id: string): void {
  if (id === selectedId.value) return
  const entry = entries.value.find((candidate) => candidate.id === id)
  if (!entry) return
  selectedId.value = id
  selectionVersion += 1
  if (!viewer) return
  try {
    viewer.setModel(entry)
  } catch {
    status.value = 'error'
  }
}

onMounted(async () => {
  // Under Nuxt's <ClientOnly> wrapper the template ref can still be unset in the first
  // mounted tick, so wait a tick (same workaround as GameStage) before creating the renderer.
  let canvas = canvasRef.value
  for (let attempt = 0; attempt < 3 && !canvas; attempt += 1) {
    await nextTick()
    canvas = canvasRef.value
  }
  if (disposed) return
  if (!canvas || !supports3d() || !active.value) {
    status.value = 'error'
    return
  }
  const version = selectionVersion
  try {
    const { ModelViewerScene: ViewerScene } = await import('~/game/render/modelViewerScene')
    if (disposed) return
    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const instance = new ViewerScene(canvas, { reducedMotion })
    await instance.init(active.value)
    if (disposed) {
      instance.dispose()
      return
    }
    viewer = instance
    viewer.setWireframe(wireframe.value)
    status.value = 'ready'
    if (selectionVersion !== version && active.value) {
      try {
        instance.setModel(active.value)
      } catch {
        status.value = 'error'
      }
    }
  } catch {
    status.value = 'error'
  }
})

onBeforeUnmount(() => {
  disposed = true
  viewer?.dispose()
  viewer = null
})
</script>

<template>
  <section class="model-viewer" :aria-label="label || '3D model guide'">
    <div class="model-viewer__stage">
      <canvas
        ref="canvasRef"
        class="model-viewer__canvas"
        :aria-label="active ? `${active.name} 3D preview` : '3D model preview'"
      />
      <p v-if="status === 'loading'" class="model-viewer__status" role="status">Loading 3D preview…</p>
      <p v-else-if="status === 'error'" class="model-viewer__status" role="status">
        3D preview unavailable in this browser.
      </p>
    </div>

    <div v-if="props.wireframeToggle" class="model-viewer__tools">
      <button
        type="button"
        class="pill-button"
        :aria-pressed="wireframe ? 'true' : 'false'"
        @click="toggleWireframe"
      >
        Wireframe: {{ wireframe ? 'On' : 'Off' }}
      </button>
    </div>

    <div v-if="props.groupTabs" class="model-viewer__tab-groups">
      <div
        v-for="group in groupedEntries"
        :key="group.category"
        class="model-viewer__tab-group"
        role="group"
        :aria-label="group.label"
      >
        <p class="model-viewer__tab-label">{{ group.label }}</p>
        <div class="model-viewer__tab-buttons">
          <button
            v-for="entry in group.entries"
            :key="entry.id"
            type="button"
            class="pill-button"
            :aria-pressed="entry.id === selectedId ? 'true' : 'false'"
            @click="selectModel(entry.id)"
          >
            {{ entry.name }}
          </button>
        </div>
      </div>
    </div>
    <div v-else class="model-viewer__tabs" role="group" aria-label="Choose a model">
      <button
        v-for="entry in entries"
        :key="entry.id"
        type="button"
        class="pill-button"
        :aria-pressed="entry.id === selectedId ? 'true' : 'false'"
        @click="selectModel(entry.id)"
      >
        {{ entry.name }}
      </button>
    </div>

    <div v-if="active" class="model-viewer__info">
      <p class="eyebrow">{{ active.categoryLabel }}</p>
      <h3>{{ active.name }}</h3>
      <p>{{ active.description }}</p>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.model-viewer {
  width: 100%;
  max-width: 48rem;
  margin: 1.5rem 0;
  text-align: left;

  &__stage {
    position: relative;
    overflow: hidden;
    aspect-ratio: 16 / 10;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-raised);
  }

  &__canvas {
    display: block;
    width: 100%;
    height: 100%;
  }

  &__status {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    padding: 1rem;
    color: var(--ink-muted);
    text-align: center;
    background: radial-gradient(circle at 50% 40%, rgba(var(--color-primary-rgb), 0.08), transparent 55%);
  }

  &__tools {
    display: flex;
    justify-content: flex-end;
    margin-top: 0.75rem;
  }

  &__tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 1rem;
  }

  &__tab-groups {
    display: grid;
    gap: 0.85rem;
    margin-top: 1rem;
  }

  &__tab-group {
    display: grid;
    gap: 0.35rem;
  }

  &__tab-label {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  &__tab-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  &__info {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-raised);

    .eyebrow {
      margin-bottom: 0.25rem;
    }

    h3 {
      margin-bottom: 0.35rem;
    }

    p:last-child {
      margin-bottom: 0;
      max-width: none;
    }
  }
}
</style>
