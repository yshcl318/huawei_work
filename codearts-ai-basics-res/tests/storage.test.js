import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadState, saveState, STORAGE_KEY } from '../src/utils/storage.js'

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('无数据启动返回 empty', () => {
    expect(loadState().status).toBe('empty')
  })

  it('保存后可完整读取', () => {
    const result = saveState({ tasks: [{ id: '1', title: '任务A', columnId: 'todo' }] })
    expect(result.ok).toBe(true)
    const loaded = loadState()
    expect(loaded.status).toBe('ok')
    expect(loaded.state.tasks).toHaveLength(1)
    expect(loaded.state.tasks[0].title).toBe('任务A')
  })

  it('损坏数据返回 corrupted', () => {
    localStorage.setItem(STORAGE_KEY, '{not-valid-json')
    expect(loadState().status).toBe('corrupted')
  })

  it('部分非法任务被跳过并保留合法数据', () => {
    const payload = {
      tasks: [
        { id: '1', title: '合法' },
        { id: '2' },
        { title: '缺少 id' },
        null
      ]
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    const result = loadState()
    expect(result.status).toBe('partially-invalid')
    expect(result.state.tasks).toHaveLength(1)
    expect(result.invalidIds).toContain('2')
  })

  it('缺失 columnId 的任务回退为待办', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tasks: [{ id: '1', title: 'A' }] }))
    const result = loadState()
    expect(result.state.tasks[0].columnId).toBe('todo')
  })

  it('写入异常时降级且不抛出', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })
    const result = saveState({ tasks: [] })
    expect(result.ok).toBe(false)
    expect(result.degraded).toBe(true)
    spy.mockRestore()
  })
})