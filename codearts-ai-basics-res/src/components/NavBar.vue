<script setup>
import ThemeSelector from './ThemeSelector.vue'

const props = defineProps({
  stats: { type: Object, required: true },
  categories: { type: Array, default: () => [] },
  currentFilter: { type: String, default: '' }
})

const emit = defineEmits(['add-task', 'reset', 'select-category', 'clear-filter'])
</script>

<template>
  <header class="navbar">
    <div class="navbar__top">
      <div class="navbar__brand">
        <span class="navbar__logo">📋</span>
        <div>
          <h1 class="navbar__title">任务管理看板</h1>
          <p class="navbar__subtitle">拖拽流转 · 多主题 · 自动保存</p>
        </div>
      </div>

      <div class="navbar__actions">
        <ThemeSelector />
        <button class="btn btn-ghost" type="button" @click="emit('reset')">重置看板</button>
        <button class="btn btn-primary" type="button" @click="emit('add-task')">＋ 新建任务</button>
      </div>
    </div>

    <div class="navbar__stats">
      <span class="stat stat--total">全部 <strong>{{ props.stats.total }}</strong></span>
      <span class="stat stat--todo">待办 <strong>{{ props.stats.todo }}</strong></span>
      <span class="stat stat--doing">进行中 <strong>{{ props.stats.doing }}</strong></span>
      <span class="stat stat--done">已完成 <strong>{{ props.stats.done }}</strong></span>
    </div>

    <div v-if="props.categories.length" class="navbar__filter">
      <button
        class="chip"
        :class="{ active: props.currentFilter === '' }"
        type="button"
        @click="emit('clear-filter')"
      >
        全部分类
      </button>
      <button
        v-for="category in props.categories"
        :key="category"
        class="chip"
        :class="{ active: props.currentFilter === category }"
        type="button"
        @click="emit('select-category', category)"
      >
        {{ category }}
      </button>
    </div>
  </header>
</template>

<style scoped>
.navbar {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding: var(--space-lg);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.navbar__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  flex-wrap: wrap;
}

.navbar__brand {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.navbar__logo {
  font-size: 30px;
}

.navbar__title {
  font-size: var(--font-size-2xl);
}

.navbar__subtitle {
  margin: 2px 0 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-weak);
}

.navbar__actions {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.navbar__stats {
  display: flex;
  gap: var(--space-sm);
  flex-wrap: wrap;
}

.stat {
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  font-size: var(--font-size-sm);
  background: var(--color-surface-2);
  color: var(--color-text-muted);
}

.stat strong {
  color: var(--color-text);
  margin-left: 2px;
}

.stat--todo strong {
  color: var(--color-todo);
}

.stat--doing strong {
  color: var(--color-doing);
}

.stat--done strong {
  color: var(--color-done);
}

.navbar__filter {
  display: flex;
  gap: var(--space-sm);
  flex-wrap: wrap;
}

.chip {
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  font-size: var(--font-size-xs);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-muted);
  transition: all var(--transition-fast);
}

.chip:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.chip.active {
  background: var(--color-primary);
  color: var(--color-primary-contrast);
  border-color: transparent;
}
</style>