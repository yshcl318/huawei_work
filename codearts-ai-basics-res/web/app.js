/* 任务管理看板 - 免构建运行时版本（基于 Vue 3 全局构建） */
;(function () {
  'use strict'

  var Vue = window.Vue
  var createApp = Vue.createApp
  var reactive = Vue.reactive
  var computed = Vue.computed
  var watch = Vue.watch
  var ref = Vue.ref
  var onMounted = Vue.onMounted

  var STORAGE_KEY = 'task-kanban:board'
  var SCHEMA_VERSION = 1
  var COLUMN_IDS = ['todo', 'doing', 'done']
  var TITLE_MAX = 50
  var DESCRIPTION_MAX = 200
  var CATEGORY_MAX = 20

  var COLUMNS = [
    { id: 'todo', title: '待办', color: 'var(--color-todo)' },
    { id: 'doing', title: '进行中', color: 'var(--color-doing)' },
    { id: 'done', title: '已完成', color: 'var(--color-done)' }
  ]

  var THEMES = [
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
        '--color-bg-gradient': 'linear-gradient(135deg, #e0f2ff 0%, #ffe6f2 50%, #fff5e0 100%)',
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

  var TOAST_MESSAGES = {
    create: ['✨ 新任务已加入待办，加油！', '📝 又一项计划就绪，行动起来！', '🚀 任务创建成功，冲鸭！'],
    update: ['✏️ 任务已更新，越来越清晰了！', '📌 内容已保存，继续保持！', '🔧 修改完成，一切尽在掌握！'],
    delete: ['🗑️ 任务已删除，轻装上阵！', '🍃 已清理完成，清爽多了！', '✔️ 删除成功，专注更重要的事吧！'],
    move: ['🔄 状态已更新，稳步推进！', '📦 任务已移动，条理更清晰！', '🧭 换个位置，节奏刚刚好！'],
    star: ['⭐ 已标记重要，优先处理吧！', '🌟 星标已切换，重点一目了然！'],
    urgent: ['🔴 已标记紧急，抓紧搞定它！', '⏰ 紧急任务已更新，注意优先级！'],
    reset: ['🧹 看板已重置，开启全新一页！', '🆕 重置完成，重新规划吧！']
  }

  var TOAST_KIND = {
    create: 'success',
    update: 'success',
    delete: 'success',
    move: 'success',
    star: 'success',
    urgent: 'warning',
    reset: 'warning',
    persistError: 'error'
  }

  var EXPLICIT_MESSAGES = {
    titleRequired: '任务标题不能为空',
    loadCorrupted: '历史数据已损坏，已重置为空看板',
    loadPartiallyInvalid: '部分无效任务已被忽略',
    loadUnavailable: '当前环境无法保存数据，刷新后数据将丢失',
    persistDegraded: '数据保存失败，刷新页面后本次修改可能丢失',
    taskNotFound: '任务已不存在'
  }

  function pickToast(type) {
    var list = TOAST_MESSAGES[type] || []
    if (!list.length) return ''
    return list[Math.floor(Math.random() * list.length)]
  }

  /* ---------- storage ---------- */
  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
  }

  function normalizeTask(raw) {
    if (!isPlainObject(raw)) return null
    if (typeof raw.id !== 'string' || !raw.id.trim()) return null
    if (typeof raw.title !== 'string' || !raw.title.trim()) return null
    var createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : Date.now()
    return {
      id: raw.id,
      title: raw.title.slice(0, 200),
      description: typeof raw.description === 'string' ? raw.description : '',
      category: typeof raw.category === 'string' ? raw.category : '',
      columnId: COLUMN_IDS.indexOf(raw.columnId) !== -1 ? raw.columnId : 'todo',
      starred: raw.starred === true,
      urgent: raw.urgent === true,
      createdAt: createdAt,
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : createdAt
    }
  }

  function validateAndMigrate(raw) {
    if (!isPlainObject(raw)) return { state: null, invalidIds: [] }
    var tasksRaw = Array.isArray(raw.tasks) ? raw.tasks : []
    var tasks = []
    var invalidIds = []
    var seen = {}
    tasksRaw.forEach(function (item) {
      var task = normalizeTask(item)
      if (!task) {
        if (isPlainObject(item) && typeof item.id === 'string') invalidIds.push(item.id)
        return
      }
      if (seen[task.id]) return
      seen[task.id] = true
      tasks.push(task)
    })
    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        tasks: tasks,
        currentFilter: typeof raw.currentFilter === 'string' ? raw.currentFilter : '',
        theme: typeof raw.theme === 'string' ? raw.theme : 'light'
      },
      invalidIds: invalidIds
    }
  }

  function loadState() {
    var rawString = null
    try {
      rawString = window.localStorage.getItem(STORAGE_KEY)
    } catch (e) {
      return { status: 'unavailable', state: null, invalidIds: [] }
    }
    if (rawString === null || rawString === '') return { status: 'empty', state: null, invalidIds: [] }
    var parsed
    try {
      parsed = JSON.parse(rawString)
    } catch (e) {
      return { status: 'corrupted', state: null, invalidIds: [] }
    }
    var result = validateAndMigrate(parsed)
    if (!result.state) return { status: 'corrupted', state: null, invalidIds: [] }
    if (result.invalidIds.length) return { status: 'partially-invalid', state: result.state, invalidIds: result.invalidIds }
    return { status: 'ok', state: result.state, invalidIds: [] }
  }

  function saveState(state) {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          tasks: state.tasks || [],
          currentFilter: state.currentFilter || '',
          theme: state.theme || 'light',
          updatedAt: Date.now()
        })
      )
      return { ok: true, degraded: false }
    } catch (e) {
      return { ok: false, degraded: true }
    }
  }

  /* ---------- validators ---------- */
  function validateTaskInput(input) {
    var title = typeof input.title === 'string' ? input.title.trim() : ''
    if (!title) return { ok: false, field: 'title', message: '任务标题不能为空' }
    if (title.length > TITLE_MAX) return { ok: false, field: 'title', message: '标题长度不能超过 ' + TITLE_MAX + ' 个字符' }
    var description = typeof input.description === 'string' ? input.description.trim() : ''
    if (description.length > DESCRIPTION_MAX) return { ok: false, field: 'description', message: '描述长度不能超过 ' + DESCRIPTION_MAX + ' 个字符' }
    var category = typeof input.category === 'string' ? input.category.trim() : ''
    if (category.length > CATEGORY_MAX) return { ok: false, field: 'category', message: '分类长度不能超过 ' + CATEGORY_MAX + ' 个字符' }
    return { ok: true, value: { title: title, description: description, category: category } }
  }

  /* ---------- theme ---------- */
  function applyTheme(id) {
    var theme = THEMES.filter(function (item) { return item.id === id })[0] || THEMES[0]
    var root = document.documentElement
    Object.keys(theme.colors).forEach(function (key) {
      root.style.setProperty(key, theme.colors[key])
    })
  }

  /* ---------- 时间格式化 ---------- */
  function formatRelativeTime(timestamp) {
    if (typeof timestamp !== 'number' || !isFinite(timestamp)) return ''
    var diff = Date.now() - timestamp
    if (diff < 0) return '刚刚'
    var minute = 60 * 1000
    var hour = 60 * minute
    var day = 24 * hour
    if (diff < minute) return '刚刚'
    if (diff < hour) return Math.floor(diff / minute) + ' 分钟前'
    if (diff < day) return Math.floor(diff / hour) + ' 小时前'
    if (diff < 7 * day) return Math.floor(diff / day) + ' 天前'
    var d = new Date(timestamp)
    function pad(n) { return n < 10 ? '0' + n : '' + n }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
  }

  /* ---------- store ---------- */
  var store = reactive({
    tasks: [],
    currentFilter: '',
    loadStatus: 'empty',
    degraded: false,
    themeId: 'light',
    toasts: [],
    modal: { visible: false, mode: 'create', task: null },
    confirm: { visible: false, message: '' },
    celebration: { visible: false, effect: 'confetti' }
  })

  var toastSeq = 0

  function notify(type) {
    var message = pickToast(type)
    if (!message) return
    var id = ++toastSeq
    store.toasts.push({ id: id, message: message, kind: TOAST_KIND[type] || 'success' })
    window.setTimeout(function () {
      var index = store.toasts.findIndex(function (t) { return t.id === id })
      if (index !== -1) store.toasts.splice(index, 1)
    }, 2600)
  }

  function showToast(message, kind) {
    var id = ++toastSeq
    store.toasts.push({ id: id, message: message, kind: kind || 'success' })
    window.setTimeout(function () {
      var index = store.toasts.findIndex(function (t) { return t.id === id })
      if (index !== -1) store.toasts.splice(index, 1)
    }, 3000)
  }

  var categories = computed(function () {
    var set = {}
    store.tasks.forEach(function (task) {
      var category = (task.category || '').trim()
      if (category) set[category] = true
    })
    return Object.keys(set)
  })

  var visibleTasks = computed(function () {
    var filter = store.currentFilter.trim()
    if (!filter) return store.tasks
    return store.tasks.filter(function (task) { return (task.category || '') === filter })
  })

  var visibleByColumn = computed(function () {
    var grouped = { todo: [], doing: [], done: [] }
    visibleTasks.value.forEach(function (task) {
      if (grouped[task.columnId]) grouped[task.columnId].push(task)
    })
    return grouped
  })

  var stats = computed(function () {
    var byColumn = { todo: 0, doing: 0, done: 0 }
    store.tasks.forEach(function (task) {
      if (byColumn[task.columnId] !== undefined) byColumn[task.columnId] += 1
    })
    return { total: store.tasks.length, todo: byColumn.todo, doing: byColumn.doing, done: byColumn.done }
  })

  function persist() {
    var result = saveState({ tasks: store.tasks, currentFilter: store.currentFilter, theme: store.themeId })
    store.degraded = !result.ok
    return result
  }

  function reconcileFilter() {
    var filter = store.currentFilter.trim()
    if (filter && categories.value.indexOf(filter) === -1) store.currentFilter = ''
  }

  function uniqueId() {
    return 't-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
  }

  function findIndex(id) {
    return store.tasks.findIndex(function (task) { return task.id === id })
  }

  function createTask(input) {
    var result = validateTaskInput(input || {})
    if (!result.ok) return result
    var now = Date.now()
    var task = {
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
    store.tasks.unshift(task)
    reconcileFilter()
    persist()
    return { ok: true, task: task }
  }

  function updateTask(id, input) {
    var index = findIndex(id)
    if (index === -1) return { ok: false, reason: 'not-found', message: EXPLICIT_MESSAGES.taskNotFound }
    var result = validateTaskInput(input || {})
    if (!result.ok) return result
    var next = Object.assign({}, store.tasks[index], {
      title: result.value.title,
      description: result.value.description,
      category: result.value.category,
      updatedAt: Date.now()
    })
    store.tasks.splice(index, 1, next)
    reconcileFilter()
    persist()
    return { ok: true, task: next }
  }

  function removeTask(id) {
    var index = findIndex(id)
    if (index === -1) return { ok: false, reason: 'not-found', message: EXPLICIT_MESSAGES.taskNotFound }
    store.tasks.splice(index, 1)
    reconcileFilter()
    persist()
    return { ok: true }
  }

  function moveTask(id, columnId) {
    if (COLUMN_IDS.indexOf(columnId) === -1) return { ok: false, reason: 'invalid-column' }
    var index = findIndex(id)
    if (index === -1) return { ok: false, reason: 'not-found', message: '任务状态已更新，请重新操作' }
    var previous = store.tasks[index]
    if (previous.columnId === columnId) return { ok: true, moved: false }
    var next = Object.assign({}, previous, { columnId: columnId, updatedAt: Date.now() })
    store.tasks.splice(index, 1, next)
    persist()
    return { ok: true, moved: true, task: next }
  }

  function toggleFlag(id, flag) {
    var index = findIndex(id)
    if (index === -1) return { ok: false, message: EXPLICIT_MESSAGES.taskNotFound }
    var next = Object.assign({}, store.tasks[index])
    next[flag] = !next[flag]
    next.updatedAt = Date.now()
    store.tasks.splice(index, 1, next)
    persist()
    return { ok: true, task: next }
  }

  function setFilter(category) {
    store.currentFilter = category || ''
    persist()
  }

  function clearFilter() {
    store.currentFilter = ''
    persist()
  }

  function resetBoard() {
    store.tasks = []
    store.currentFilter = ''
    persist()
  }

  function initFromStorage() {
    var result = loadState()
    store.loadStatus = result.status
    if (result.state) {
      store.tasks = result.state.tasks
      store.currentFilter = result.state.currentFilter || ''
      store.themeId = result.state.theme || 'light'
    }
    if (result.status === 'unavailable') store.degraded = true
    applyTheme(store.themeId)
  }

  /* ---------- components ---------- */
  var TaskCard = {
    props: { task: { type: Object, required: true } },
    emits: ['toggle-star', 'toggle-urgent', 'edit', 'remove'],
    setup: function (props) {
      var timeText = computed(function () { return formatRelativeTime(props.task.updatedAt || props.task.createdAt) })
      return { timeText: timeText }
    },
    template:
      '<article class="task-card" :class="{ \'is-starred\': task.starred, \'is-urgent\': task.urgent, \'is-done\': task.columnId === \'done\' }" :data-id="task.id" draggable="true">' +
      '<header class="task-card__head"><h4 class="task-card__title" :title="task.title">{{ task.title }}</h4>' +
      '<div class="task-card__actions">' +
      '<button class="icon-btn star" :class="{ active: task.starred }" type="button" title="星标" @click="$emit(\'toggle-star\', task.id)">★</button>' +
      '<button class="icon-btn urgent" :class="{ active: task.urgent }" type="button" title="标记紧急" @click="$emit(\'toggle-urgent\', task.id)">!</button>' +
      '</div></header>' +
      '<p v-if="task.description" class="task-card__desc">{{ task.description }}</p>' +
      '<footer class="task-card__foot">' +
      '<span v-if="task.category" class="task-card__tag">{{ task.category }}</span>' +
      '<span v-else class="task-card__tag is-empty">无分类</span>' +
      '<time class="task-card__time">{{ timeText }}</time>' +
      '</footer>' +
      '<div class="task-card__tools">' +
      '<button class="tool-btn" type="button" @click="$emit(\'edit\', task)">编辑</button>' +
      '<button class="tool-btn danger" type="button" @click="$emit(\'remove\', task.id)">删除</button>' +
      '</div></article>'
  }

  var EmptyState = {
    props: {
      icon: { type: String, default: '📋' },
      title: { type: String, default: '' },
      hint: { type: String, default: '' }
    },
    template:
      '<div class="empty-state"><div class="empty-state__icon">{{ icon }}</div>' +
      '<p v-if="title" class="empty-state__title">{{ title }}</p>' +
      '<p v-if="hint" class="empty-state__hint">{{ hint }}</p></div>'
  }

  var KanbanColumn = {
    components: { TaskCard: TaskCard, EmptyState: EmptyState },
    props: { column: { type: Object, required: true }, tasks: { type: Array, default: function () { return [] } } },
    emits: ['move', 'toggle-star', 'toggle-urgent', 'edit', 'remove'],
    setup: function (props, ctx) {
      var isOver = ref(false)
      var draggingId = ref('')
      function onDragStart(event) {
        var card = event.target.closest ? event.target.closest('.task-card') : null
        if (!card) return
        draggingId.value = card.getAttribute('data-id') || ''
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move'
          try { event.dataTransfer.setData('text/plain', draggingId.value) } catch (e) {}
        }
      }
      function onDragOver() { isOver.value = true }
      function onDragLeave(event) {
        if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget)) isOver.value = false
      }
      function onDrop(event) {
        event.preventDefault()
        isOver.value = false
        var id = draggingId.value
        if (!id && event.dataTransfer) { try { id = event.dataTransfer.getData('text/plain') } catch (e) {} }
        draggingId.value = ''
        if (!id) return
        ctx.emit('move', id, props.column.id)
      }
      return { isOver: isOver, onDragStart: onDragStart, onDragOver: onDragOver, onDragLeave: onDragLeave, onDrop: onDrop }
    },
    template:
      '<section class="kanban-column" :class="{ \'is-over\': isOver }" :data-column-id="column.id" ' +
      '@dragstart="onDragStart" @dragend="isOver = false" @dragover.prevent="onDragOver" @dragenter.prevent="onDragOver" @dragleave="onDragLeave" @drop="onDrop">' +
      '<header class="kanban-column__head"><span class="kanban-column__dot" :style="{ backgroundColor: column.color }"></span>' +
      '<h3 class="kanban-column__title">{{ column.title }}</h3>' +
      '<span class="kanban-column__count">{{ tasks.length }}</span></header>' +
      '<div class="kanban-column__body">' +
      '<TaskCard v-for="task in tasks" :key="task.id" :task="task" ' +
      '@toggle-star="$emit(\'toggle-star\', $event)" @toggle-urgent="$emit(\'toggle-urgent\', $event)" ' +
      '@edit="$emit(\'edit\', $event)" @remove="$emit(\'remove\', $event)" />' +
      '<EmptyState v-if="tasks.length === 0" :icon="isOver ? \'📥\' : \'📝\'" :title="isOver ? \'松开即可放入此列\' : \'暂无任务\'" hint="拖拽卡片到此处，或点击右上角新建任务" />' +
      '</div></section>'
  }

  var ThemeSelector = {
    setup: function () {
      var open = ref(false)
      var current = computed(function () {
        return THEMES.filter(function (t) { return t.id === store.themeId })[0] || THEMES[0]
      })
      function choose(id) {
        store.themeId = id
        applyTheme(id)
        persist()
        open.value = false
      }
      function hover(id) { applyTheme(id) }
      function leave() { applyTheme(store.themeId) }
      function toggle() { open.value = !open.value }
      return { open: open, themes: THEMES, current: current, choose: choose, hover: hover, leave: leave, toggle: toggle }
    },
    template:
      '<div class="theme-selector">' +
      '<button class="theme-selector__trigger btn" type="button" @click.stop="toggle"><span>{{ current.emoji }}</span><span class="theme-selector__name">{{ current.name }}</span></button>' +
      '<ul v-if="open" class="theme-selector__menu">' +
      '<li v-for="theme in themes" :key="theme.id">' +
      '<button class="theme-selector__item" :class="{ active: theme.id === current.id }" type="button" @mouseenter="hover(theme.id)" @mouseleave="leave" @click="choose(theme.id)"><span>{{ theme.emoji }}</span><span>{{ theme.name }}</span></button>' +
      '</li></ul></div>'
    }

  var NavBar = {
    components: { ThemeSelector: ThemeSelector },
    props: {
      stats: { type: Object, required: true },
      categories: { type: Array, default: function () { return [] } },
      currentFilter: { type: String, default: '' }
    },
    emits: ['add-task', 'reset', 'select-category', 'clear-filter'],
    template:
      '<header class="navbar">' +
      '<div class="navbar__top">' +
      '<div class="navbar__brand"><span class="navbar__logo">📋</span><div><h1 class="navbar__title">任务管理看板</h1><p class="navbar__subtitle">拖拽流转 · 多主题 · 自动保存</p></div></div>' +
      '<div class="navbar__actions"><ThemeSelector />' +
      '<button class="btn btn-ghost" type="button" @click="$emit(\'reset\')">重置看板</button>' +
      '<button class="btn btn-primary" type="button" @click="$emit(\'add-task\')">＋ 新建任务</button></div>' +
      '</div>' +
      '<div class="navbar__stats">' +
      '<span class="stat stat--total">全部 <strong>{{ stats.total }}</strong></span>' +
      '<span class="stat stat--todo">待办 <strong>{{ stats.todo }}</strong></span>' +
      '<span class="stat stat--doing">进行中 <strong>{{ stats.doing }}</strong></span>' +
      '<span class="stat stat--done">已完成 <strong>{{ stats.done }}</strong></span>' +
      '</div>' +
      '<div v-if="categories.length" class="navbar__filter">' +
      '<button class="chip" :class="{ active: currentFilter === \'\' }" type="button" @click="$emit(\'clear-filter\')">全部分类</button>' +
      '<button v-for="category in categories" :key="category" class="chip" :class="{ active: currentFilter === category }" type="button" @click="$emit(\'select-category\', category)">{{ category }}</button>' +
      '</div></header>'
  }

  var AddTaskModal = {
    props: {
      visible: { type: Boolean, default: false },
      mode: { type: String, default: 'create' },
      task: { type: Object, default: null },
      categories: { type: Array, default: function () { return [] } }
    },
    emits: ['close', 'submit'],
    setup: function (props, ctx) {
      var title = ref('')
      var description = ref('')
      var category = ref('')
      var errorField = ref('')
      var errorMessage = ref('')
      var shaking = ref(false)
      var heading = computed(function () { return props.mode === 'edit' ? '编辑任务' : '新建任务' })
      var submitText = computed(function () { return props.mode === 'edit' ? '保存修改' : '创建任务' })
      watch(function () { return [props.visible, props.mode, props.task] }, function () {
        if (!props.visible) return
        if (props.mode === 'edit' && props.task) {
          title.value = props.task.title || ''
          description.value = props.task.description || ''
          category.value = props.task.category || ''
        } else {
          title.value = ''
          description.value = ''
          category.value = ''
        }
        errorField.value = ''
        errorMessage.value = ''
      }, { immediate: true })
      function submit() {
        var result = validateTaskInput({ title: title.value, description: description.value, category: category.value })
        if (!result.ok) {
          errorField.value = result.field
          errorMessage.value = result.message
          shaking.value = true
          window.setTimeout(function () { shaking.value = false }, 420)
          return
        }
        errorField.value = ''
        errorMessage.value = ''
        ctx.emit('submit', {
          id: props.mode === 'edit' && props.task ? props.task.id : undefined,
          input: result.value
        })
      }
      function close() { ctx.emit('close') }
      return {
        title: title, description: description, category: category,
        errorField: errorField, errorMessage: errorMessage, shaking: shaking,
        heading: heading, submitText: submitText, submit: submit, close: close
      }
    },
    template:
      '<div v-if="visible" class="modal-overlay" @click.self="close">' +
      '<div class="modal" :class="{ shaking: shaking }">' +
      '<header class="modal__head"><h2 class="modal__title">{{ heading }}</h2>' +
      '<button class="modal__close" type="button" @click="close">✕</button></header>' +
      '<form class="modal__form" @submit.prevent="submit">' +
      '<label class="field" :class="{ \'has-error\': errorField === \'title\' }"><span class="field__label">标题 <em>*</em></span>' +
      '<input v-model="title" class="field__input" type="text" placeholder="例如：完成季度汇报" maxlength="80" /></label>' +
      '<label class="field" :class="{ \'has-error\': errorField === \'description\' }"><span class="field__label">描述</span>' +
      '<textarea v-model="description" class="field__input field__textarea" rows="3" placeholder="补充任务细节（可选，最多 200 字）"></textarea></label>' +
      '<label class="field" :class="{ \'has-error\': errorField === \'category\' }"><span class="field__label">分类</span>' +
      '<input v-model="category" class="field__input" type="text" list="category-options" placeholder="例如：工作 / 生活（可选）" maxlength="30" />' +
      '<datalist id="category-options"><option v-for="item in categories" :key="item" :value="item"></option></datalist></label>' +
      '<p v-if="errorMessage" class="modal__error">{{ errorMessage }}</p>' +
      '<p v-else class="modal__hint">标题必填，描述与分类可选</p>' +
      '<footer class="modal__foot"><button class="btn" type="button" @click="close">取消</button>' +
      '<button class="btn btn-primary" type="submit">{{ submitText }}</button></footer>' +
      '</form></div></div>'
  }

  var FunToast = {
    setup: function () {
      var icons = { success: '✅', error: '⚠️', warning: '🔔' }
      function remove(id) {
        var index = store.toasts.findIndex(function (t) { return t.id === id })
        if (index !== -1) store.toasts.splice(index, 1)
      }
      return { store: store, icons: icons, remove: remove }
    },
    template:
      '<div class="toast-container">' +
      '<div v-for="toast in store.toasts" :key="toast.id" class="toast" :class="\'toast--\' + toast.kind" @click="remove(toast.id)">' +
      '<span class="toast__icon">{{ icons[toast.kind] }}</span>' +
      '<span class="toast__msg">{{ toast.message }}</span></div></div>'
  }

  var Celebration = {
    props: { visible: { type: Boolean, default: false }, effect: { type: String, default: 'confetti' } },
    emits: ['complete'],
    setup: function (props, ctx) {
      var particles = ref([])
      function spawn() {
        var glyphs = props.effect === 'stars' ? ['★', '✦'] : props.effect === 'hearts' ? ['❤', '💖'] : ['🎉', '✨', '🎊', '⭐', '💛']
        var colors = ['#4361ee', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#f472b6']
        var list = []
        for (var i = 0; i < 60; i += 1) {
          list.push({
            id: i,
            glyph: glyphs[i % glyphs.length],
            style: {
              left: Math.random() * 100 + 'vw',
              color: colors[i % colors.length],
              animationDuration: 1.2 + Math.random() * 1.2 + 's',
              animationDelay: Math.random() * 0.4 + 's',
              fontSize: 14 + Math.random() * 16 + 'px'
            }
          })
        }
        particles.value = list
        window.setTimeout(function () {
          particles.value = []
          ctx.emit('complete')
        }, 2000)
      }
      watch(function () { return props.visible }, function (value) {
        if (value) spawn()
        else particles.value = []
      })
      return { particles: particles }
    },
    template: '<div v-if="visible" class="celebration"><span v-for="p in particles" :key="p.id" :style="p.style">{{ p.glyph }}</span></div>'
  }

  var App = {
    components: {
      NavBar: NavBar,
      KanbanColumn: KanbanColumn,
      AddTaskModal: AddTaskModal,
      FunToast: FunToast,
      Celebration: Celebration
    },
    setup: function () {
      function openCreate() { store.modal = { visible: true, mode: 'create', task: null } }
      function openEdit(task) { store.modal = { visible: true, mode: 'edit', task: task } }
      function closeModal() { store.modal = { visible: false, mode: 'create', task: null } }

      function handleSubmit(payload) {
        if (payload.id) {
          var updated = updateTask(payload.id, payload.input)
          if (!updated.ok) { showToast(updated.message || EXPLICIT_MESSAGES.taskNotFound, 'error'); return }
          closeModal()
          notify('update')
          if (store.degraded) showToast(EXPLICIT_MESSAGES.persistDegraded, 'error')
          return
        }
        var created = createTask(payload.input)
        if (!created.ok) { showToast(created.message || EXPLICIT_MESSAGES.titleRequired, 'error'); return }
        closeModal()
        notify('create')
        if (store.degraded) showToast(EXPLICIT_MESSAGES.persistDegraded, 'error')
      }

      function handleMove(taskId, columnId) {
        var result = moveTask(taskId, columnId)
        if (!result.ok) { if (result.message) showToast(result.message, 'error'); return }
        if (!result.moved) return
        notify('move')
        if (columnId === 'done') {
          var effects = ['confetti', 'stars', 'hearts']
          store.celebration = { visible: true, effect: effects[Math.floor(Math.random() * effects.length)] }
        }
        if (store.degraded) showToast(EXPLICIT_MESSAGES.persistDegraded, 'error')
      }

      function handleToggleStar(id) {
        var result = toggleFlag(id, 'starred')
        if (result.ok) notify('star')
        else showToast(result.message || EXPLICIT_MESSAGES.taskNotFound, 'error')
      }

      function handleToggleUrgent(id) {
        var result = toggleFlag(id, 'urgent')
        if (result.ok) notify('urgent')
        else showToast(result.message || EXPLICIT_MESSAGES.taskNotFound, 'error')
      }

      function handleRemove(id) {
        var result = removeTask(id)
        if (!result.ok) { showToast(result.message || EXPLICIT_MESSAGES.taskNotFound, 'error'); return }
        notify('delete')
        if (store.degraded) showToast(EXPLICIT_MESSAGES.persistDegraded, 'error')
      }

      function askReset() {
        store.confirm = { visible: true, message: '确定要清空看板中的所有任务吗？此操作不可撤销。' }
      }

      function confirmReset() {
        resetBoard()
        store.confirm = { visible: false, message: '' }
        notify('reset')
      }

      function selectCategory(category) { setFilter(category) }
      function clearFilterAction() { clearFilter() }
      function onCelebrationComplete() { store.celebration = { visible: false, effect: 'confetti' } }

      onMounted(function () {
        if (store.loadStatus === 'corrupted') showToast(EXPLICIT_MESSAGES.loadCorrupted, 'error')
        else if (store.loadStatus === 'partially-invalid') showToast(EXPLICIT_MESSAGES.loadPartiallyInvalid, 'warning')
        else if (store.loadStatus === 'unavailable') showToast(EXPLICIT_MESSAGES.loadUnavailable, 'error')
      })

      return {
        store: store,
        columns: COLUMNS,
        categories: categories,
        visibleByColumn: visibleByColumn,
        stats: stats,
        openCreate: openCreate,
        openEdit: openEdit,
        closeModal: closeModal,
        handleSubmit: handleSubmit,
        handleMove: handleMove,
        handleToggleStar: handleToggleStar,
        handleToggleUrgent: handleToggleUrgent,
        handleRemove: handleRemove,
        askReset: askReset,
        confirmReset: confirmReset,
        selectCategory: selectCategory,
        clearFilterAction: clearFilterAction,
        onCelebrationComplete: onCelebrationComplete
      }
    },
    template:
      '<div class="app">' +
      '<NavBar :stats="stats" :categories="categories" :current-filter="store.currentFilter" ' +
      '@add-task="openCreate" @reset="askReset" @select-category="selectCategory" @clear-filter="clearFilterAction" />' +
      '<p v-if="store.degraded" class="degraded-banner">⚠️ 当前环境无法保存数据，刷新后本次修改可能丢失</p>' +
      '<main class="board">' +
      '<KanbanColumn v-for="column in columns" :key="column.id" :column="column" :tasks="visibleByColumn[column.id]" ' +
      '@move="handleMove" @toggle-star="handleToggleStar" @toggle-urgent="handleToggleUrgent" @edit="openEdit" @remove="handleRemove" />' +
      '</main>' +
      '<AddTaskModal :visible="store.modal.visible" :mode="store.modal.mode" :task="store.modal.task" :categories="categories" @close="closeModal" @submit="handleSubmit" />' +
      '<div v-if="store.confirm.visible" class="modal-overlay" @click.self="store.confirm = { visible: false, message: \'\' }">' +
      '<div class="confirm-dialog"><h3 class="confirm-dialog__title">确认操作</h3>' +
      '<p class="confirm-dialog__message">{{ store.confirm.message }}</p>' +
      '<div class="confirm-dialog__foot"><button class="btn" type="button" @click="store.confirm = { visible: false, message: \'\' }">取消</button>' +
      '<button class="btn btn-danger" type="button" @click="confirmReset">确定重置</button></div></div></div>' +
      '<FunToast />' +
      '<Celebration :visible="store.celebration.visible" :effect="store.celebration.effect" @complete="onCelebrationComplete" />' +
      '</div>'
  }

  initFromStorage()
  createApp(App).mount('#app')
})()