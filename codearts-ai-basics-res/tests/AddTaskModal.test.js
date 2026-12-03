import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import AddTaskModal from '../src/components/AddTaskModal.vue'

describe('AddTaskModal', () => {
  it('新建模式渲染标题', () => {
    const wrapper = mount(AddTaskModal, {
      props: { visible: true, mode: 'create', categories: ['工作'] }
    })
    expect(wrapper.text()).toContain('新建任务')
  })

  it('空标题提交被拦截且表单不关闭', async () => {
    const wrapper = mount(AddTaskModal, { props: { visible: true, mode: 'create' } })
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeFalsy()
    expect(wrapper.emitted('close')).toBeFalsy()
    expect(wrapper.text()).toContain('任务标题不能为空')
  })

  it('合法输入提交并携带规范化数据', async () => {
    const wrapper = mount(AddTaskModal, { props: { visible: true, mode: 'create' } })
    await wrapper.find('input.field__input').setValue('  新任务  ')
    await wrapper.find('form').trigger('submit')
    const events = wrapper.emitted('submit')
    expect(events).toBeTruthy()
    expect(events[0][0].input.title).toBe('新任务')
    expect(events[0][0].id).toBeUndefined()
  })

  it('允许无分类创建', async () => {
    const wrapper = mount(AddTaskModal, { props: { visible: true, mode: 'create' } })
    await wrapper.find('input.field__input').setValue('无分类任务')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')[0][0].input.category).toBe('')
  })

  it('编辑模式回填任务数据并携带 id', async () => {
    const task = { id: '9', title: '旧标题', description: '旧描述', category: '工作' }
    const wrapper = mount(AddTaskModal, { props: { visible: true, mode: 'edit', task } })
    expect(wrapper.find('input.field__input').element.value).toBe('旧标题')
    expect(wrapper.text()).toContain('编辑任务')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')[0][0].id).toBe('9')
  })

  it('点击取消发出 close 事件', async () => {
    const wrapper = mount(AddTaskModal, { props: { visible: true, mode: 'create' } })
    await wrapper.find('.modal__foot .btn').trigger('click')
    expect(wrapper.emitted('close')).toBeTruthy()
  })
})