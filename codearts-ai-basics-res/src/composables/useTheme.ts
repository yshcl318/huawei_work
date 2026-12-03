import { computed, ref } from 'vue'
import { THEMES, DEFAULT_THEME_ID, getTheme } from '../config/themes'
import { applyTheme } from '../utils/cssVariables'

const currentThemeId = ref<string>(DEFAULT_THEME_ID)
const previewThemeId = ref<string>('')

let initialized = false

function apply(id: string): void {
  applyTheme(getTheme(id).colors)
}

function setTheme(id: string): void {
  currentThemeId.value = id
  previewThemeId.value = ''
  apply(id)
}

function previewTheme(id: string): void {
  previewThemeId.value = id
  apply(id)
}

function cancelPreview(): void {
  previewThemeId.value = ''
  apply(currentThemeId.value)
}

function cycleTheme(): void {
  const index = THEMES.findIndex((theme) => theme.id === currentThemeId.value)
  const next = THEMES[(index + 1) % THEMES.length]
  setTheme(next.id)
}

function init(): void {
  if (initialized) return
  initialized = true
  apply(currentThemeId.value)
}

export function useTheme() {
  init()
  const currentTheme = computed(() => getTheme(currentThemeId.value))
  return {
    themes: THEMES,
    currentThemeId,
    currentTheme,
    previewThemeId,
    setTheme,
    previewTheme,
    cancelPreview,
    cycleTheme
  }
}