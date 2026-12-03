export const TITLE_MAX = 50
export const DESCRIPTION_MAX = 200
export const CATEGORY_MAX = 20

export interface TaskInput {
  title?: string
  description?: string
  category?: string
}

export interface NormalizedInput {
  title: string
  description: string
  category: string
}

export type ValidationField = 'title' | 'description' | 'category'

export interface ValidationFailure {
  ok: false
  field: ValidationField
  message: string
}

export interface ValidationSuccess {
  ok: true
  value: NormalizedInput
}

export type ValidationResult = ValidationFailure | ValidationSuccess

interface FieldResult {
  ok: boolean
  message?: string
  value: string
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function validateTitle(raw: unknown): FieldResult {
  const value = asText(raw).trim()
  if (value.length === 0) {
    return { ok: false, message: '任务标题不能为空', value }
  }
  if (value.length > TITLE_MAX) {
    return { ok: false, message: `标题长度不能超过 ${TITLE_MAX} 个字符`, value }
  }
  return { ok: true, value }
}

export function validateDescription(raw: unknown): FieldResult {
  const value = asText(raw).trim()
  if (value.length > DESCRIPTION_MAX) {
    return { ok: false, message: `描述长度不能超过 ${DESCRIPTION_MAX} 个字符`, value }
  }
  return { ok: true, value }
}

export function validateCategory(raw: unknown): FieldResult {
  const value = asText(raw).trim()
  if (value.length > CATEGORY_MAX) {
    return { ok: false, message: `分类长度不能超过 ${CATEGORY_MAX} 个字符`, value }
  }
  return { ok: true, value }
}

export function validateTaskInput(input: TaskInput | null | undefined): ValidationResult {
  const title = validateTitle(input?.title)
  if (!title.ok) {
    return { ok: false, field: 'title', message: title.message ?? '任务标题不能为空' }
  }
  const description = validateDescription(input?.description)
  if (!description.ok) {
    return { ok: false, field: 'description', message: description.message ?? '描述不合法' }
  }
  const category = validateCategory(input?.category)
  if (!category.ok) {
    return { ok: false, field: 'category', message: category.message ?? '分类不合法' }
  }
  return {
    ok: true,
    value: {
      title: title.value,
      description: description.value,
      category: category.value
    }
  }
}