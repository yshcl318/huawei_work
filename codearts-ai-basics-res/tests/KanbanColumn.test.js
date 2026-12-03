import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import KanbanColumn from '../src/components/KanbanColumn.vue'

const column = { id: 'todo', title: '待办', color: 'red' }

function buildTask(overrides = {}) {
  const now = Date.now()
  return {
    id: '1',
    title: '任务A',
    description: '',
    category: '',
    columnId: 'todo',
    starred: false,
    urgent: false,
    createdAt: now,
    updatedAt: now,
    ...overrides
  }
}

describe('KanbanColumn', () => {
  it('渲染列标题与任务计数', () => {
    const wrapper = mount(KanbanColumn, { props: { column, tasks: [buildTask()] } })
    expect(wrapper.text()).toContain('待办')
    expect(wrapper.find('.kanban-column__count').text()).toBe('1')
  })

  it('空列展示空状态', () => {
    const wrapper = mount(KanbanColumn, { props: { column, tasks: [] } })
    expect(wrapper.find('.empty-state').exists()).toBe(true)
  })

  it('拖拽落点发出 move 事件并携带目标任务列', async () => {
    const wrapper = mount(KanbanColumn, { props: { column, tasks: [buildTask()] } })
    await wrapper.find('.task-card').trigger('dragstart', {
      dataTransfer: { setData() {}, getData: () => '1', effectAllowed: '' }
    })
    await wrapper.find('.kanban-column').trigger('drop', {
      dataTransfer: { getData: () => '1' }
    })
    expect(wrapper.emitted('move')).toBeTruthy()
    expect(wrapper.emitted('move')[0]).toEqual(['1', 'todo'])
  })

  it('子卡片事件向上透传', async () => {
    const wrapper = mount(KanbanColumn, { props: { column, tasks: [buildTask()] } })
    await wrapper.find('.icon-btn.star').trigger('click')
    expect(wrapper.emitted('toggle-star')[0]).toEqual(['1'])
  })

  it('拖拽经过时添加高亮类名', async () => {
    const wrapper = mount(KanbanColumn, { props: { column, tasks: [] } })
    await wrapper.find('.kanban-column').trigger('dragover')
    expect(wrapper.find('.kanban-column').classes()).toContain('is-over')
  })
})