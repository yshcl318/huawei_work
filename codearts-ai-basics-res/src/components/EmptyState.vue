<script setup>
import { ref } from 'vue'

const props = defineProps({
  icon: { type: String, default: '📋' },
  title: { type: String, default: '' },
  hint: { type: String, default: '' },
  actionText: { type: String, default: '' },
  actionIcon: { type: String, default: '' }
})

defineEmits(['action'])
</script>

<template>
  <div class="empty-state">
    <div class="empty-state__icon">{{ props.icon }}</div>
    <p v-if="props.title" class="empty-state__title">{{ props.title }}</p>
    <p v-if="props.hint" class="empty-state__hint">{{ props.hint }}</p>
    <button
      v-if="props.actionText"
      class="btn btn-primary empty-state__action"
      type="button"
      @click="$emit('action')"
    >
      <span v-if="props.actionIcon">{{ props.actionIcon }}</span>
      {{ props.actionText }}
    </button>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-sm);
  padding: var(--space-lg) var(--space-md);
  text-align: center;
  color: var(--color-text-weak);
  animation: fade-in var(--transition-base) both;
}

.empty-state__icon {
  font-size: 32px;
  animation: float 3s ease-in-out infinite;
}

.empty-state__title {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  font-weight: 500;
}

.empty-state__hint {
  margin: 0;
  font-size: var(--font-size-xs);
  line-height: 1.5;
}

.empty-state__action {
  margin-top: var(--space-xs);
  padding: 6px 14px;
  font-size: var(--font-size-sm);
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-4px);
  }
}
</style>