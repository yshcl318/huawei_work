import { describe, expect, it } from 'vitest'
import {
  validateTitle,
  validateDescription,
  validateCategory,
  validateTaskInput,
  TITLE_MAX
} from '../src/utils/validators.ts'

describe('validators', () => {
  it('标题为空或仅空白时失败', () => {
    expect(validateTitle('').ok).toBe(false)
    expect(validateTitle('   ').ok).toBe(false)
    expect(validateTitle('').message).toBe('任务标题不能为空')
  })

  it('标题超长失败、边界值通过', () => {
    expect(validateTitle('a'.repeat(TITLE_MAX + 1)).ok).toBe(false)
    expect(validateTitle('a'.repeat(TITLE_MAX)).ok).toBe(true)
  })

  it('描述可选，超长失败', () => {
    expect(validateDescription('').ok).toBe(true)
    expect(validateDescription('a'.repeat(201)).ok).toBe(false)
  })

  it('分类可选，超长失败', () => {
    expect(validateCategory('').ok).toBe(true)
    expect(validateCategory('a'.repeat(21)).ok).toBe(false)
  })

  it('聚合校验去除首尾空格并返回首个错误字段', () => {
    const ok = validateTaskInput({ title: '  任务  ', description: ' 描述 ', category: ' 工作 ' })
    expect(ok.ok).toBe(true)
    expect(ok.value).toEqual({ title: '任务', description: '描述', category: '工作' })

    const failed = validateTaskInput({ title: '', description: '' })
    expect(failed.ok).toBe(false)
    expect(failed.field).toBe('title')
  })
})