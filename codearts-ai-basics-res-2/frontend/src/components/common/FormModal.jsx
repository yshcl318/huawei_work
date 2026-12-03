import React, { useState } from 'react'
import { Modal, Form } from 'antd'

/**
 * 通用表单弹窗组件
 * - 支持 新增 / 编辑 两种模式
 * - 内置 loading 与提交回调
 */
export default function FormModal({
  open,
  title,
  onCancel,
  onSubmit,
  formProps,
  children,
  width = 520
}) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)

  async function handleOk() {
    try {
      const values = await form.validateFields()
      setLoading(true)
      await onSubmit(values)
      form.resetFields()
    } catch (e) {
      // 校验失败或提交失败，不关闭
    } finally {
      setLoading(false)
    }
  }

  function handleCancel() {
    form.resetFields()
    onCancel?.()
  }

  return (
    <Modal
      open={open}
      title={title}
      width={width}
      onCancel={handleCancel}
      onOk={handleOk}
      confirmLoading={loading}
      destroyOnClose
    >
      <Form form={form} layout="vertical" {...formProps}>
        {children}
      </Form>
    </Modal>
  )
}