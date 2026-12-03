export interface ThemeColors {
  [cssVariable: string]: string
}

export interface ThemeDefinition {
  id: string
  name: string
  emoji: string
  colors: ThemeColors
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'light',
    name: '亮色',
    emoji: '☀️',
    colors: {
      '--color-bg': '#f5f6fa',
      '--color-bg-gradient': 'linear-gradient(135deg, #eef1f8 0%, #f8f9fc 100%)',
      '--color-surface': '#ffffff',
      '--color-surface-2': '#f0f2f7',
      '--color-surface-hover': '#f7f8fb',
      '--color-text': '#1f2333',
      '--color-text-muted': '#6b7280',
      '--color-text-weak': '#9aa0ad',
      '--color-border': '#e3e7ef',
      '--color-primary': '#4361ee',
      '--color-primary-hover': '#3651dd',
      '--color-primary-contrast': '#ffffff',
      '--color-shadow': 'rgba(31, 35, 51, 0.08)',
      '--color-shadow-strong': 'rgba(31, 35, 51, 0.16)'
    }
  },
  {
    id: 'dark',
    name: '暗色',
    emoji: '🌙',
    colors: {
      '--color-bg': '#12141c',
      '--color-bg-gradient': 'linear-gradient(135deg, #0f1118 0%, #171a24 100%)',
      '--color-surface': '#1c1f2b',
      '--color-surface-2': '#262a38',
      '--color-surface-hover': '#2e3343',
      '--color-text': '#eef1f8',
      '--color-text-muted': '#a5adc0',
      '--color-text-weak': '#7b8398',
      '--color-border': '#333849',
      '--color-primary': '#6c8bff',
      '--color-primary-hover': '#849bff',
      '--color-primary-contrast': '#0f1118',
      '--color-shadow': 'rgba(0, 0, 0, 0.4)',
      '--color-shadow-strong': 'rgba(0, 0, 0, 0.6)'
    }
  },
  {
    id: 'colorful',
    name: '多彩',
    emoji: '🎨',
    colors: {
      '--color-bg': '#fdeef5',
      '--color-bg-gradient':
        'linear-gradient(135deg, #e0f2ff 0%, #ffe6f2 50%, #fff5e0 100%)',
      '--color-surface': '#ffffff',
      '--color-surface-2': '#f6ecff',
      '--color-surface-hover': '#fbf3ff',
      '--color-text': '#2a1e4a',
      '--color-text-muted': '#7a6a9c',
      '--color-text-weak': '#a396c2',
      '--color-border': '#eddcff',
      '--color-primary': '#8b5cf6',
      '--color-primary-hover': '#7c3aed',
      '--color-primary-contrast': '#ffffff',
      '--color-shadow': 'rgba(139, 92, 246, 0.14)',
      '--color-shadow-strong': 'rgba(139, 92, 246, 0.28)'
    }
  }
]

export const DEFAULT_THEME_ID = 'light'

export function getTheme(id: string): ThemeDefinition {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]
}