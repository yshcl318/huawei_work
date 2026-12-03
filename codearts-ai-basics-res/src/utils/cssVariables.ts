export function applyTheme(colors: Record<string, string>): void {
  if (!colors || typeof colors !== 'object') return
  const root = document.documentElement
  Object.entries(colors).forEach(([variable, value]) => {
    if (typeof value === 'string') {
      root.style.setProperty(variable, value)
    }
  })
}

export function getCssVariable(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

export function clearThemeVariables(colors: Record<string, string>): void {
  if (!colors || typeof colors !== 'object') return
  const root = document.documentElement
  Object.keys(colors).forEach((variable) => {
    root.style.removeProperty(variable)
  })
}