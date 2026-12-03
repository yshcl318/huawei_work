const STORAGE_KEY = 'task-kanban:board'
const SCHEMA_VERSION = 1
const COLUMN_IDS = ['todo', 'doing', 'done']

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizeTask(raw) {
  if (!isPlainObject(raw)) return null
  if (typeof raw.id !== 'string' || raw.id.trim() === '') return null
  if (typeof raw.title !== 'string' || raw.title.trim() === '') return null
  const createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : Date.now()
  return {
    id: raw.id,
    title: raw.title.slice(0, 200),
    description: typeof raw.description === 'string' ? raw.description : '',
    category: typeof raw.category === 'string' ? raw.category : '',
    columnId: COLUMN_IDS.includes(raw.columnId) ? raw.columnId : 'todo',
    starred: raw.starred === true,
    urgent: raw.urgent === true,
    createdAt,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : createdAt
  }
}

export function validateAndMigrate(raw) {
  if (!isPlainObject(raw)) {
    return { state: null, invalidIds: [] }
  }

  const tasksRaw = Array.isArray(raw.tasks) ? raw.tasks : []
  const invalidIds = []
  const tasks = []
  const seen = new Set()

  for (const item of tasksRaw) {
    const task = normalizeTask(item)
    if (!task) {
      if (isPlainObject(item) && typeof item.id === 'string') invalidIds.push(item.id)
      continue
    }
    if (seen.has(task.id)) continue
    seen.add(task.id)
    tasks.push(task)
  }

  return {
    state: {
      schemaVersion: SCHEMA_VERSION,
      tasks,
      currentFilter: typeof raw.currentFilter === 'string' ? raw.currentFilter : '',
      theme: typeof raw.theme === 'string' ? raw.theme : '',
      updatedAt: Date.now()
    },
    invalidIds
  }
}

export function loadState() {
  let rawString = null
  try {
    rawString = window.localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    return { status: 'unavailable', state: null, invalidIds: [] }
  }

  if (rawString === null || rawString === '') {
    return { status: 'empty', state: null, invalidIds: [] }
  }

  let parsed
  try {
    parsed = JSON.parse(rawString)
  } catch (error) {
    return { status: 'corrupted', state: null, invalidIds: [] }
  }

  const { state, invalidIds } = validateAndMigrate(parsed)
  if (!state) {
    return { status: 'corrupted', state: null, invalidIds: [] }
  }
  if (invalidIds.length > 0) {
    return { status: 'partially-invalid', state, invalidIds }
  }
  return { status: 'ok', state, invalidIds: [] }
}

export function saveState(state) {
  if (!isPlainObject(state)) {
    return { ok: false, degraded: true }
  }
  try {
    const payload = JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      tasks: Array.isArray(state.tasks) ? state.tasks : [],
      currentFilter: typeof state.currentFilter === 'string' ? state.currentFilter : '',
      theme: typeof state.theme === 'string' ? state.theme : '',
      updatedAt: Date.now()
    })
    window.localStorage.setItem(STORAGE_KEY, payload)
    return { ok: true, degraded: false }
  } catch (error) {
    return { ok: false, degraded: true }
  }
}

export { STORAGE_KEY, SCHEMA_VERSION, COLUMN_IDS }