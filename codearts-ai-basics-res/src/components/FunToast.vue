<script setup>
import { useToast } from '../composables/useToast'

const { toasts, remove } = useToast()

const ICONS = {
  success: '✅',
  error: '⚠️',
  warning: '🔔'
}
</script>

<template>
  <div class="toast-container" aria-live="polite">
    <transition-group name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast"
        :class="`toast--${toast.kind}`"
        role="status"
        @click="remove(toast.id)"
      >
        <span class="toast__icon">{{ ICONS[toast.kind] || '💬' }}</span>
        <span class="toast__msg">{{ toast.message }}</span>
        <span class="toast__bar"></span>
      </div>
    </transition-group>
  </div>
</template>

<style scoped>
.toast-container {
  position: fixed;
  top: var(--space-lg);
  right: var(--space-lg);
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  pointer-events: none;
}

.toast {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-width: 240px;
  max-width: 360px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-md);
  font-size: var(--font-size-sm);
  pointer-events: auto;
  cursor: pointer;
  overflow: hidden;
}

.toast--success {
  border-left: 4px solid var(--color-success);
}

.toast--error {
  border-left: 4px solid var(--color-danger);
}

.toast--warning {
  border-left: 4px solid var(--color-warning);
}

.toast__icon {
  flex-shrink: 0;
}

.toast__msg {
  flex: 1;
  line-height: 1.4;
}

.toast__bar {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  width: 100%;
  background: currentColor;
  opacity: 0.25;
  animation: shrink 2.6s linear forwards;
  transform-origin: left;
}

.toast:hover .toast__bar {
  animation-play-state: paused;
}

@keyframes shrink {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity var(--transition-base), transform var(--transition-base);
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(24px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(24px);
}
</style>