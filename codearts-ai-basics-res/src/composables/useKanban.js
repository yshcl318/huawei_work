import { computed, ref } from 'vue'
import { loadState, saveState } from '../utils/storage.js'
import { validateTaskInput } from '../utils/validators'
import { log } from '../utils/logger'

export const COLUMNS = [
  { id: 'todo', title: '待办', color: 'var(--color-todo)' },
  { id: 'doing', title: '进行中', color: 'var(--color-doing)' },
  { id: 'done', title: '已完成', color: 'var(--color-done)' }
]

const COLUMN_IDS = COLUMNS.map((column) => column.id)

const tasks = ref([])
const currentFilter = ref('')
const loadStatus = ref('empty')
const loadInvalidCount = ref(0)
const degraded = ref(false)
const initialized = ref(false)

function uniqueId() {
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function findIndex(id) {
  return tasks.value.findIndex((task) => task.id === id)
}

const categories = computed(() => {
  const set = new Set()
  tasks.value.forEach((task) => {
    const category = (task.category || '').trim()
    if (category) set.add(category)
  })
  return Array.from(set)
})

const visibleTasks = computed(() => {
  const filter = currentFilter.value.trim()
  if (!filter) return tasks.value
  return tasks.value.filter((task) => (task.category || '') === filter)
})

const visibleTasksByColumn = computed(() => {
  const grouped = { todo: [], doing: [], done: [] }
  visibleTasks.value.forEach((task) => {
    if (grouped[task.columnId]) grouped[task.columnId].push(task)
  })
  return grouped
})

const stats = computed(() => {
  const byColumn = { todo: 0, doing: 0, done: 0 }
  tasks.value.forEach((task) => {
    if (byColumn[task.columnId] !== undefined) byColumn[task.columnId] += 1
  })
  return { total: tasks.value.length, todo: byColumn.todo, doing: byColumn.doing, done: byColumn.done }
})

function persist() {
  const result = saveState({ tasks: tasks.value, currentFilter: currentFilter.value })
  degraded.value = !result.ok
  if (!result.ok) {
    log({ action: 'persist', result: 'failure' })
  }
  return result
}

function reconcileFilter() {
  const filter = currentFilter.value.trim()
  if (filter && !categories.value.includes(filter)) {
    currentFilter.value = ''
  }
}

function createTask(input) {
  const result = validateTaskInput(input || {})
  if (!result.ok) {
    log({ action: 'create', result: 'failure' })
    return { ok: false, field: result.field, message: result.message }
  }
  const now = Date.now()
  const task = {
    id: uniqueId(),
    title: result.value.title,
    description: result.value.description,
    category: result.value.category,
    columnId: 'todo',
    starred: false,
    urgent: false,
    createdAt: now,
    updatedAt: now
  }
  tasks.value = [task, ...tasks.value]
  reconcileFilter()
  persist()
  log({ action: 'create', taskId: task.id, result: 'success' })
  return { ok: true, task, degraded: degraded.value }
}

function updateTask(id, input) {
  const index = findIndex(id)
  if (index === -1) {
    log({ action: 'update', taskId: id, result: 'failure' })
    return { ok: false, reason: 'not-found', message: '任务已不存在' }
  }
  const result = validateTaskInput(input || {})
  if (!result.ok) {
    log({ action: 'update', taskId: id, result: 'failure' })
    return { ok: false, field: result.field, message: result.message }
  }
  const previous = tasks.value[index]
  const next = {
    ...previous,
    title: result.value.title,
    description: result.value.description,
    category: result.value.category,
    updatedAt: Date.now()
  }
  tasks.value.splice(index, 1, next)
  reconcileFilter()
  persist()
  log({ action: 'update', taskId: id, result: 'success' })
  return { ok: true, task: next, degraded: degraded.value }
}

function removeTask(id) {
  const index = findIndex(id)
  if (index === -1) {
    log({ action: 'remove', taskId: id, result: 'failure' })
    return { ok: false, reason: 'not-found', message: '任务已不存在' }
  }
  tasks.value.splice(index, 1)
  reconcileFilter()
  persist()
  log({ action: 'remove', taskId: id, result: 'success' })
  return { ok: true, degraded: degraded.value }
}

function moveTask(taskId, toColumnId) {
  if (!COLUMN_IDS.includes(toColumnId)) {
    return { ok: false, reason: 'invalid-column' }
  }
  const index = findIndex(taskId)
  if (index === -1) {
    log({ action: 'move', taskId, result: 'failure' })
    return { ok: false, reason: 'not-found', message: '任务状态已更新，请重新操作' }
  }
  const previous = tasks.value[index]
  if (previous.columnId === toColumnId) {
    return { ok: true, moved: false }
  }
  const next = { ...previous, columnId: toColumnId, updatedAt: Date.now() }
  tasks.value.splice(index, 1, next)
  persist()
  log({ action: 'move', taskId, result: 'success' })
  return { ok: true, moved: true, task: next, toColumnId, degraded: degraded.value }
}

function toggleFlag(id, flag) {
  const index = findIndex(id)
  if (index === -1) {
    return { ok: false, reason: 'not-found', message: '任务已不存在' }
  }
  const previous = tasks.value[index]
  const next = { ...previous, [flag]: !previous[flag], updatedAt: Date.now() }
  tasks.value.splice(index, 1, next)
  persist()
  log({ action: flag, taskId: id, result: 'success' })
  return { ok: true, task: next, degraded: degraded.value }
}

function toggleStar(id) {
  return toggleFlag(id, 'starred')
}

function toggleUrgent(id) {
  return toggleFlag(id, 'urgent')
}

function setFilter(category) {
  currentFilter.value = typeof category === 'string' ? category : ''
  persist()
}

function clearFilter() {
  currentFilter.value = ''
  persist()
}

function resetBoard() {
  tasks.value = []
  currentFilter.value = ''
  persist()
  log({ action: 'reset', result: 'success' })
  return { ok: true, degraded: degraded.value }
}

function initFromStorage() {
  const result = loadState()
  loadStatus.value = result.status
  loadInvalidCount.value = Array.isArray(result.invalidIds) ? result.invalidIds.length : 0
  if (result.state) {
    tasks.value = result.state.tasks
    currentFilter.value = result.state.currentFilter || ''
  }
  if (result.status === 'unavailable') {
    degraded.value = true
  }
  initialized.value = true
  return result
}

export function useKanban() {
  if (!initialized.value) {
    initFromStorage()
  }
  return {
    tasks,
    columns: COLUMNS,
    categories,
    visibleTasksByColumn,
    stats,
    currentFilter,
    loadStatus,
    loadInvalidCount,
    degraded,
    createTask,
    updateTask,
    removeTask,
    moveTask,
    toggleStar,
    toggleUrgent,
    setFilter,
    clearFilter,
    resetBoard
  }
}