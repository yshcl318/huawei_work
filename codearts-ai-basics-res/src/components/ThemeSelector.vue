<script setup>
import { ref, onBeforeUnmount } from 'vue'
import { useTheme } from '../composables/useTheme'

const { themes, currentThemeId, currentTheme, previewTheme, cancelPreview, setTheme } = useTheme()

const open = ref(false)

function toggle() {
  open.value = !open.value
}

function close() {
  open.value = false
}

function choose(id) {
  setTheme(id)
  close()
}

function onHover(id) {
  previewTheme(id)
}

function onLeave() {
  cancelPreview()
}

function onDocumentClick(event) {
  if (!event.target.closest('.theme-selector')) {
    close()
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', onDocumentClick)
}
onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('click', onDocumentClick)
  }
})
</script>

<template>
  <div class="theme-selector">
    <button class="theme-selector__trigger btn" type="button" @click.stop="toggle">
      <span>{{ currentTheme.emoji }}</span>
      <span class="theme-selector__name">{{ currentTheme.name }}</span>
    </button>

    <transition name="pop">
      <ul v-if="open" class="theme-selector__menu">
        <li v-for="theme in themes" :key="theme.id">
          <button
            class="theme-selector__item"
            :class="{ active: theme.id === currentThemeId }"
            type="button"
            @mouseenter="onHover(theme.id)"
            @mouseleave="onLeave"
            @click="choose(theme.id)"
          >
            <span>{{ theme.emoji }}</span>
            <span>{{ theme.name }}</span>
          </button>
        </li>
      </ul>
    </transition>
  </div>
</template>

<style scoped>
.theme-selector {
  position: relative;
  z-index: var(--z-dropdown);
}

.theme-selector__trigger {
  padding: 6px 12px;
  font-size: var(--font-size-sm);
}

.theme-selector__name {
  margin-left: var(--space-xs);
}

.theme-selector__menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  margin: 0;
  padding: var(--space-xs);
  list-style: none;
  min-width: 140px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}

.theme-selector__item {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  width: 100%;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  font-size: var(--font-size-sm);
  text-align: left;
  transition: background-color var(--transition-fast);
}

.theme-selector__item:hover {
  background: var(--color-surface-2);
}

.theme-selector__item.active {
  color: var(--color-primary);
  font-weight: 600;
  background: var(--color-surface-2);
}
</style>