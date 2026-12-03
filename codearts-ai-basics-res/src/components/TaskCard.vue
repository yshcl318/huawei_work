<script setup>
import { computed } from 'vue'
import { formatRelativeTime } from '../utils/timeFormat'

const props = defineProps({
  task: { type: Object, required: true }
})

defineEmits(['toggle-star', 'toggle-urgent', 'edit', 'remove'])

const timeText = computed(() => formatRelativeTime(props.task.updatedAt || props.task.createdAt))
</script>

<template>
  <article
    class="task-card"
    :class="{ 'is-starred': task.starred, 'is-urgent': task.urgent, 'is-done': task.columnId === 'done' }"
    :data-id="task.id"
    draggable="true"
  >
    <header class="task-card__head">
      <h4 class="task-card__title" :title="task.title">{{ task.title }}</h4>
      <div class="task-card__actions">
        <button
          class="icon-btn star"
          :class="{ active: task.starred }"
          type="button"
          title="星标"
          @click="$emit('toggle-star', task.id)"
        >
          ★
        </button>
        <button
          class="icon-btn urgent"
          :class="{ active: task.urgent }"
          type="button"
          title="标记紧急"
          @click="$emit('toggle-urgent', task.id)"
        >
          !
        </button>
      </div>
    </header>

    <p v-if="task.description" class="task-card__desc">{{ task.description }}</p>

    <footer class="task-card__foot">
      <span v-if="task.category" class="task-card__tag">{{ task.category }}</span>
      <span v-else class="task-card__tag is-empty">无分类</span>
      <time class="task-card__time">{{ timeText }}</time>
    </footer>

    <div class="task-card__tools">
      <button class="tool-btn" type="button" @click="$emit('edit', task)">编辑</button>
      <button class="tool-btn danger" type="button" @click="$emit('remove', task.id)">删除</button>
    </div>
  </article>
</template>

<style scoped>
.task-card {
  position: relative;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 3px solid transparent;
  border-radius: var(--radius-md);
  padding: var(--space-md);
  margin-bottom: var(--space-sm);
  box-shadow: var(--shadow-sm);
  cursor: grab;
  transition: transform var(--transition-fast), box-shadow var(--transition-fast),
    border-color var(--transition-fast);
}

.task-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.task-card:active {
  cursor: grabbing;
}

.task-card.is-urgent {
  border-left-color: var(--color-urgent);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.25), var(--shadow-sm);
}

.task-card.is-starred .task-card__title::before {
  content: '⭐ ';
}

.task-card.is-done .task-card__title {
  text-decoration: line-through;
  color: var(--color-text-muted);
}

.task-card__head {
  display: flex;
  align-items: flex-start;
  gap: var(--space-sm);
}

.task-card__title {
  flex: 1;
  font-size: var(--font-size-md);
  line-height: 1.4;
  word-break: break-word;
}

.task-card__actions {
  display: flex;
  gap: 4px;
}

.icon-btn {
  width: 24px;
  height: 24px;
  border-radius: var(--radius-sm);
  font-size: 14px;
  line-height: 1;
  color: var(--color-text-weak);
  transition: background-color var(--transition-fast), color var(--transition-fast);
}

.icon-btn:hover {
  background: var(--color-surface-2);
}

.icon-btn.star.active {
  color: var(--color-star);
}

.icon-btn.urgent.active {
  color: #fff;
  background: var(--color-urgent);
}

.task-card__desc {
  margin: var(--space-sm) 0 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  line-height: 1.5;
  word-break: break-word;
  white-space: pre-wrap;
}

.task-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  margin-top: var(--space-sm);
}

.task-card__tag {
  display: inline-block;
  max-width: 60%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 2px 8px;
  font-size: var(--font-size-xs);
  border-radius: var(--radius-pill);
  background: var(--color-surface-2);
  color: var(--color-text-muted);
}

.task-card__tag.is-empty {
  opacity: 0.6;
  font-style: italic;
}

.task-card__time {
  font-size: var(--font-size-xs);
  color: var(--color-text-weak);
  white-space: nowrap;
}

.task-card__tools {
  display: flex;
  gap: var(--space-sm);
  margin-top: var(--space-sm);
  opacity: 0;
  transform: translateY(-2px);
  transition: opacity var(--transition-fast), transform var(--transition-fast);
}

.task-card:hover .task-card__tools,
.task-card:focus-within .task-card__tools {
  opacity: 1;
  transform: translateY(0);
}

.tool-btn {
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
}

.tool-btn:hover {
  background: var(--color-surface-2);
  color: var(--color-text);
}

.tool-btn.danger:hover {
  color: var(--color-danger);
  border-color: var(--color-danger);
}
</style>