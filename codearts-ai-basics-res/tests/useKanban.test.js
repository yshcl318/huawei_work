import { beforeEach, describe, expect, it, vi } from 'vitest'

async function freshKanban() {
  vi.resetModules()
  localStorage.clear()
  const mod = await import('../src/composables/useKanban.js')
  return mod.useKanban()
}

describe('useKanban', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('创建任务进入待办列', async () => {
    const kanban = await freshKanban()
    const result = kanban.createTask({ title: '任务A' })
    expect(result.ok).toBe(true)
    expect(result.task.columnId).toBe('todo')
    expect(kanban.stats.value.total).toBe(1)
  })

  it('空标题创建失败', async () => {
    const kanban = await freshKanban()
    const result = kanban.createTask({ title: '   ' })
    expect(result.ok).toBe(false)
    expect(result.field).toBe('title')
    expect(kanban.stats.value.total).toBe(0)
  })

  it('跨列移动更新状态', async () => {
    const kanban = await freshKanban()
    const created = kanban.createTask({ title: '任务A' })
    const moved = kanban.moveTask(created.task.id, 'doing')
    expect(moved.moved).toBe(true)
    expect(kanban.visibleTasksByColumn.value.doing).toHaveLength(1)
  })

  it('同列移动不产生状态变更', async () => {
    const kanban = await freshKanban()
    const created = kanban.createTask({ title: '任务A' })
    const moved = kanban.moveTask(created.task.id, 'todo')
    expect(moved.ok).toBe(true)
    expect(moved.moved).toBe(false)
  })

  it('编辑仅更新内容且保持列不变', async () => {
    const kanban = await freshKanban()
    const created = kanban.createTask({ title: '任务A' })
    kanban.moveTask(created.task.id, 'doing')
    const updated = kanban.updateTask(created.task.id, { title: '任务B', description: 'x' })
    expect(updated.ok).toBe(true)
    expect(updated.task.columnId).toBe('doing')
    expect(updated.task.title).toBe('任务B')
  })

  it('筛选与状态正交，取消后恢复', async () => {
    const kanban = await freshKanban()
    kanban.createTask({ title: 'A', category: '工作' })
    kanban.createTask({ title: 'B', category: '生活' })
    kanban.setFilter('工作')
    expect(kanban.visibleTasksByColumn.value.todo).toHaveLength(1)
    kanban.clearFilter()
    expect(kanban.visibleTasksByColumn.value.todo).toHaveLength(2)
  })

  it('分类消失后自动取消失效筛选', async () => {
    const kanban = await freshKanban()
    const created = kanban.createTask({ title: 'A', category: '工作' })
    kanban.setFilter('工作')
    kanban.updateTask(created.task.id, { title: 'A', category: '' })
    expect(kanban.currentFilter.value).toBe('')
  })

  it('删除任务减少计数', async () => {
    const kanban = await freshKanban()
    const created = kanban.createTask({ title: '任务A' })
    expect(kanban.removeTask(created.task.id).ok).toBe(true)
    expect(kanban.stats.value.total).toBe(0)
  })

  it('允许同名任务重复创建', async () => {
    const kanban = await freshKanban()
    expect(kanban.createTask({ title: '同名' }).ok).toBe(true)
    expect(kanban.createTask({ title: '同名' }).ok).toBe(true)
    expect(kanban.stats.value.total).toBe(2)
  })
})