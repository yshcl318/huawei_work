<script setup>
import { computed, ref, watch } from 'vue'
import { validateTaskInput } from '../utils/validators'

const props = defineProps({
  visible: { type: Boolean, default: false },
  mode: { type: String, default: 'create' },
  task: { type: Object, default: null },
  categories: { type: Array, default: () => [] }
})

const emit = defineEmits(['close', 'submit'])

const title = ref('')
const description = ref('')
const category = ref('')
const errorField = ref('')
const errorMessage = ref('')
const shaking = ref(false)

const heading = computed(() => (props.mode === 'edit' ? '编辑任务' : '新建任务'))
const submitText = computed(() => (props.mode === 'edit' ? '保存修改' : '创建任务'))

function fillFromTask(task) {
  title.value = task?.title || ''
  description.value = task?.description || ''
  category.value = task?.category || ''
  errorField.value = ''
  errorMessage.value = ''
}

function resetForm() {
  title.value = ''
  description.value = ''
  category.value = ''
  errorField.value = ''
  errorMessage.value = ''
}

watch(
  () => [props.visible, props.mode, props.task],
  () => {
    if (!props.visible) return
    if (props.mode === 'edit' && props.task) {
      fillFromTask(props.task)
    } else {
      resetForm()
    }
  },
  { immediate: true }
)

function fail(field, message) {
  errorField.value = field
  errorMessage.value = message
  shaking.value = true
  window.setTimeout(() => {
    shaking.value = false
  }, 420)
}

function handleSubmit() {
  const result = validateTaskInput({
    title: title.value,
    description: description.value,
    category: category.value
  })
  if (!result.ok) {
    fail(result.field, result.message)
    return
  }
  errorField.value = ''
  errorMessage.value = ''
  emit('submit', {
    id: props.mode === 'edit' && props.task ? props.task.id : undefined,
    input: result.value
  })
}

function close() {
  emit('close')
}
</script>

<template>
  <transition name="fade">
    <div v-if="visible" class="modal-overlay" @click.self="close">
      <transition name="slide" appear>
        <div class="modal" :class="{ shaking }" role="dialog" aria-modal="true">
          <header class="modal__head">
            <h2 class="modal__title">{{ heading }}</h2>
            <button class="modal__close" type="button" @click="close">✕</button>
          </header>

          <form class="modal__form" @submit.prevent="handleSubmit">
            <label class="field" :class="{ 'has-error': errorField === 'title' }">
              <span class="field__label">标题 <em>*</em></span>
              <input
                v-model="title"
                class="field__input"
                type="text"
                placeholder="例如：完成季度汇报"
                maxlength="80"
                @input="errorField === 'title' && (errorField = '')"
              />
            </label>

            <label class="field" :class="{ 'has-error': errorField === 'description' }">
              <span class="field__label">描述</span>
              <textarea
                v-model="description"
                class="field__input field__textarea"
                rows="3"
                placeholder="补充任务细节（可选，最多 200 字）"
              ></textarea>
            </label>

            <label class="field" :class="{ 'has-error': errorField === 'category' }">
              <span class="field__label">分类</span>
              <input
                v-model="category"
                class="field__input"
                type="text"
                list="category-options"
                placeholder="例如：工作 / 生活（可选）"
                maxlength="30"
              />
              <datalist id="category-options">
                <option v-for="item in categories" :key="item" :value="item"></option>
              </datalist>
            </label>

            <p v-if="errorMessage" class="modal__error">{{ errorMessage }}</p>
            <p v-else class="modal__hint">标题必填，描述与分类可选</p>

            <footer class="modal__foot">
              <button class="btn" type="button" @click="close">取消</button>
              <button class="btn btn-primary" type="submit">{{ submitText }}</button>
            </footer>
          </form>
        </div>
      </transition>
    </div>
  </transition>
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-md);
  background: rgba(15, 17, 24, 0.45);
  backdrop-filter: blur(2px);
}

.modal {
  width: 100%;
  max-width: 460px;
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-lg);
  padding: var(--space-lg);
}

.modal.shaking {
  animation: shake 0.4s ease;
}

.modal__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-md);
}

.modal__title {
  font-size: var(--font-size-xl);
}

.modal__close {
  width: 28px;
  height: 28px;
  border-radius: var(--radius-sm);
  color: var(--color-text-weak);
}

.modal__close:hover {
  background: var(--color-surface-2);
}

.modal__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field__label {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.field__label em {
  color: var(--color-danger);
  font-style: normal;
}

.field__input {
  padding: 9px 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}

.field__input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.15);
  outline: none;
}

.field__textarea {
  resize: vertical;
  min-height: 68px;
}

.field.has-error .field__input {
  border-color: var(--color-danger);
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.14);
}

.modal__error {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-danger);
}

.modal__hint {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-weak);
}

.modal__foot {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
  margin-top: var(--space-xs);
}
</style>