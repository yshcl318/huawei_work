import { reactive } from 'vue'

export type ToastKind = 'success' | 'error' | 'warning'

export interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

const state = reactive<{ items: ToastItem[] }>({ items: [] })
let sequence = 0

function remove(id: number): void {
  const index = state.items.findIndex((item) => item.id === id)
  if (index !== -1) state.items.splice(index, 1)
}

function show(message: string, kind: ToastKind = 'success', duration = 2600): number {
  const id = ++sequence
  state.items.push({ id, message, kind })
  if (duration > 0) {
    setTimeout(() => remove(id), duration)
  }
  return id
}

function success(message: string, duration?: number): number {
  return show(message, 'success', duration)
}

function error(message: string, duration?: number): number {
  return show(message, 'error', duration)
}

function warning(message: string, duration?: number): number {
  return show(message, 'warning', duration)
}

function clear(): void {
  state.items.splice(0, state.items.length)
}

export function useToast() {
  return { toasts: state.items, show, success, error, warning, remove, clear }
}