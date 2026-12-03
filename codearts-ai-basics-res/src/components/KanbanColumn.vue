<script setup>
import { ref } from 'vue'
import TaskCard from './TaskCard.vue'
import EmptyState from './EmptyState.vue'

const props = defineProps({
  column: { type: Object, required: true },
  tasks: { type: Array, default: () => [] }
})

const emit = defineEmits(['move', 'toggle-star', 'toggle-urgent', 'edit', 'remove'])

const isOver = ref(false)
const draggingId = ref('')

function onDragStart(event) {
  const card = event.target.closest('.task-card')
  if (!card) return
  const id = card.getAttribute('data-id') || ''
  draggingId.value = id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }
}

function onDragEnd() {
  isOver.value = false
}

function onDragOver() {
  isOver.value = true
}

function onDragLeave(event) {
  const related = event.relatedTarget
  if (!related || !event.currentTarget.contains(related)) {
    isOver.value = false
  }
}

function onDrop(event) {
  event.preventDefault()
  isOver.value = false
  let id = draggingId.value
  if (!id && event.dataTransfer) {
    id = event.dataTransfer.getData('text/plain')
  }
  draggingId.value = ''
  if (!id) return
  emit('move', id, props.column.id)
}
</script>

<template>
  <section
    class="kanban-column"
    :class="{ 'is-over': isOver }"
    :data-column-id="column.id"
    @dragstart="onDragStart"
    @dragend="onDragEnd"
    @dragover.prevent="onDragOver"
    @dragenter.prevent="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <header class="kanban-column__head">
      <span class="kanban-column__dot" :style="{ backgroundColor: column.color }"></span>
      <h3 class="kanban-column__title">{{ column.title }}</h3>
      <span class="kanban-column__count">{{ tasks.length }}</span>
    </header>

    <div class="kanban-column__body">
      <transition-group name="list" tag="div" class="kanban-column__list">
        <TaskCard
          v-for="task in tasks"
          :key="task.id"
          :task="task"
          @toggle-star="emit('toggle-star', $event)"
          @toggle-urgent="emit('toggle-urgent', $event)"
          @edit="emit('edit', $event)"
          @remove="emit('remove', $event)"
        />
      </transition-group>

      <EmptyState
        v-if="tasks.length === 0"
        :icon="isOver ? '📥' : '📝'"
        :title="isOver ? '松开即可放入此列' : '暂无任务'"
        hint="拖拽卡片到此处，或点击右上角新建任务"
      />
    </div>
  </section>
</template>

<style scoped>
.kanban-column {
  display: flex;
  flex-direction: column;
  min-height: 220px;
  background: var(--color-surface-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  transition: background-color var(--transition-fast), border-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.kanban-column.is-over {
  border-color: var(--color-primary);
  background: var(--color-surface-hover);
  box-shadow: 0 0 0 2px rgba(67, 97, 238, 0.18);
}

.kanban-column__head {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-bottom: var(--space-md);
}

.kanban-column__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.kanban-column__title {
  font-size: var(--font-size-lg);
  flex: 1;
}

.kanban-column__count {
  min-width: 24px;
  height: 24px;
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 600;
}

.kanban-column__body {
  position: relative;
  flex: 1;
  min-height: 120px;
}

.kanban-column__list {
  position: relative;
}
</style>