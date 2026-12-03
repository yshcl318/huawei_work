import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import TaskCard from '../src/components/TaskCard.vue'

function buildTask(overrides = {}) {
  const now = Date.now()
  return {
    id: '1',
    title: '写单元测试',
    description: '覆盖核心逻辑',
    category: '工作',
    columnId: 'todo',
    starred: false,
    urgent: false,
    createdAt: now,
    updatedAt: now,
    ...overrides
  }
}

describe('TaskCard', () => {
  it('渲染标题、描述与分类', () => {
    const wrapper = mount(TaskCard, { props: { task: buildTask() } })
    expect(wrapper.text()).toContain('写单元测试')
    expect(wrapper.text()).toContain('覆盖核心逻辑')
    expect(wrapper.text()).toContain('工作')
  })

  it('无分类时展示占位文案', () => {
    const wrapper = mount(TaskCard, { props: { task: buildTask({ category: '' }) } })
    expect(wrapper.text()).toContain('无分类')
  })

  it('点击星标发出 toggle-star 事件', async () => {
    const wrapper = mount(TaskCard, { props: { task: buildTask() } })
    await wrapper.find('.icon-btn.star').trigger('click')
    expect(wrapper.emitted('toggle-star')[0]).toEqual(['1'])
  })

  it('点击紧急发出 toggle-urgent 事件', async () => {
    const wrapper = mount(TaskCard, { props: { task: buildTask() } })
    await wrapper.find('.icon-btn.urgent').trigger('click')
    expect(wrapper.emitted('toggle-urgent')[0]).toEqual(['1'])
  })

  it('点击删除发出 remove 事件', async () => {
    const wrapper = mount(TaskCard, { props: { task: buildTask() } })
    await wrapper.find('.tool-btn.danger').trigger('click')
    expect(wrapper.emitted('remove')[0]).toEqual(['1'])
  })

  it('点击编辑发出 edit 事件并携带任务', async () => {
    const task = buildTask()
    const wrapper = mount(TaskCard, { props: { task } })
    await wrapper.find('.tool-btn:not(.danger)').trigger('click')
    expect(wrapper.emitted('edit')[0][0]).toMatchObject({ id: '1' })
  })

  it('具备拖拽属性与标识', () => {
    const wrapper = mount(TaskCard, { props: { task: buildTask() } })
    expect(wrapper.attributes('draggable')).toBe('true')
    expect(wrapper.attributes('data-id')).toBe('1')
  })

  it('紧急任务附加高亮类名', () => {
    const wrapper = mount(TaskCard, { props: { task: buildTask({ urgent: true }) } })
    expect(wrapper.classes()).toContain('is-urgent')
  })
})