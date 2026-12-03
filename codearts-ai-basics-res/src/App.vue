<script setup>
import { onMounted, ref } from 'vue'
import NavBar from './components/NavBar.vue'
import KanbanColumn from './components/KanbanColumn.vue'
import AddTaskModal from './components/AddTaskModal.vue'
import FunToast from './components/FunToast.vue'
import Celebration from './components/Celebration.vue'
import { useKanban } from './composables/useKanban'
import { useToast } from './composables/useToast'
import { pickToastMessage, TOAST_KIND_BY_TYPE, EXPLICIT_MESSAGES } from './config/toastMessages'

const {
  columns,
  categories,
  visibleTasksByColumn,
  stats,
  currentFilter,
  loadStatus,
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
} = useKanban()

const toast = useToast()

const modalVisible = ref(false)
const modalMode = ref('create')
const editingTask = ref(null)

const confirmVisible = ref(false)
const confirmMessage = ref('')

const celebrationVisible = ref(false)
const celebrationEffect = ref('confetti')

function notify(type) {
  toast.show(pickToastMessage(type), TOAST_KIND_BY_TYPE[type])
}

function openCreate() {
  modalMode.value = 'create'
  editingTask.value = null
  modalVisible.value = true
}

function openEdit(task) {
  modalMode.value = 'edit'
  editingTask.value = task
  modalVisible.value = true
}

function closeModal() {
  modalVisible.value = false
  editingTask.value = null
}

function handleSubmit(payload) {
  if (modalMode.value === 'edit' && payload.id) {
    const result = updateTask(payload.id, payload.input)
    if (!result.ok) {
      toast.error(result.message || EXPLICIT_MESSAGES.taskNotFound)
      return
    }
    closeModal()
    notify('update')
    if (result.degraded) toast.error(EXPLICIT_MESSAGES.persistDegraded)
    return
  }

  const result = createTask(payload.input)
  if (!result.ok) {
    toast.error(result.message || EXPLICIT_MESSAGES.titleRequired)
    return
  }
  closeModal()
  notify('create')
  if (result.degraded) toast.error(EXPLICIT_MESSAGES.persistDegraded)
}

function triggerCelebration() {
  const effects = ['confetti', 'stars', 'hearts']
  celebrationEffect.value = effects[Math.floor(Math.random() * effects.length)]
  celebrationVisible.value = true
}

function handleMove(taskId, columnId) {
  const result = moveTask(taskId, columnId)
  if (!result.ok) {
    if (result.message) toast.error(result.message)
    return
  }
  if (!result.moved) return
  notify('move')
  if (columnId === 'done') triggerCelebration()
  if (result.degraded) toast.error(EXPLICIT_MESSAGES.persistDegraded)
}

function handleToggleStar(id) {
  const result = toggleStar(id)
  if (result.ok) notify('star')
  else toast.error(result.message || EXPLICIT_MESSAGES.taskNotFound)
}

function handleToggleUrgent(id) {
  const result = toggleUrgent(id)
  if (result.ok) notify('urgent')
  else toast.error(result.message || EXPLICIT_MESSAGES.taskNotFound)
}

function handleRemove(id) {
  const result = removeTask(id)
  if (!result.ok) {
    toast.error(result.message || EXPLICIT_MESSAGES.taskNotFound)
    return
  }
  notify('delete')
  if (result.degraded) toast.error(EXPLICIT_MESSAGES.persistDegraded)
}

function askReset() {
  confirmMessage.value = '确定要清空看板中的所有任务吗？此操作不可撤销。'
  confirmVisible.value = true
}

function confirmReset() {
  resetBoard()
  confirmVisible.value = false
  notify('reset')
}

function handleSelectCategory(category) {
  setFilter(category)
}

function handleClearFilter() {
  clearFilter()
}

onMounted(() => {
  const status = loadStatus.value
  if (status === 'corrupted') {
    toast.error(EXPLICIT_MESSAGES.loadCorrupted)
  } else if (status === 'partially-invalid') {
    toast.warning(EXPLICIT_MESSAGES.loadPartiallyInvalid)
  } else if (status === 'unavailable') {
    toast.error(EXPLICIT_MESSAGES.loadUnavailable)
  }
})
</script>

<template>
  <div class="app">
    <NavBar
      :stats="stats"
      :categories="categories"
      :current-filter="currentFilter"
      @add-task="openCreate"
      @reset="askReset"
      @select-category="handleSelectCategory"
      @clear-filter="handleClearFilter"
    />

    <p v-if="degraded" class="degraded-banner">⚠️ 当前环境无法保存数据，刷新后本次修改可能丢失</p>

    <main class="board">
      <KanbanColumn
        v-for="column in columns"
        :key="column.id"
        :column="column"
        :tasks="visibleTasksByColumn[column.id]"
        @move="handleMove"
        @toggle-star="handleToggleStar"
        @toggle-urgent="handleToggleUrgent"
        @edit="openEdit"
        @remove="handleRemove"
      />
    </main>

    <AddTaskModal
      :visible="modalVisible"
      :mode="modalMode"
      :task="editingTask"
      :categories="categories"
      @close="closeModal"
      @submit="handleSubmit"
    />

    <transition name="fade">
      <div v-if="confirmVisible" class="confirm-overlay" @click.self="confirmVisible = false">
        <div class="confirm-dialog" role="alertdialog">
          <h3 class="confirm-dialog__title">确认操作</h3>
          <p class="confirm-dialog__message">{{ confirmMessage }}</p>
          <div class="confirm-dialog__foot">
            <button class="btn" type="button" @click="confirmVisible = false">取消</button>
            <button class="btn btn-danger" type="button" @click="confirmReset">确定重置</button>
          </div>
        </div>
      </div>
    </transition>

    <FunToast />
    <Celebration
      :visible="celebrationVisible"
      :effect="celebrationEffect"
      @complete="celebrationVisible = false"
    />
  </div>
</template>

<style scoped>
.app {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-lg);
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}

.board {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-md);
  align-items: start;
}

.degraded-banner {
  margin: 0;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid var(--color-danger);
  color: var(--color-danger);
  font-size: var(--font-size-sm);
}

.confirm-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-md);
  background: rgba(15, 17, 24, 0.45);
}

.confirm-dialog {
  width: 100%;
  max-width: 380px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  padding: var(--space-lg);
}

.confirm-dialog__title {
  font-size: var(--font-size-lg);
  margin-bottom: var(--space-sm);
}

.confirm-dialog__message {
  margin: 0 0 var(--space-md);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: 1.5;
}

.confirm-dialog__foot {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
}

@media (max-width: 900px) {
  .board {
    grid-template-columns: 1fr;
  }
}
</style>