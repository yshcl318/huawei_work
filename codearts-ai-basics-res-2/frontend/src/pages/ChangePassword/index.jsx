import React, { useState } from 'react'
import { Form, Input, Button, message } from 'antd'
import PageCard from '../../components/common/PageCard'
import { changePassword } from '../../api/auth'

/**
 * 修改密码页（公共页面，所有角色可访问）
 */
export default function ChangePasswordPage() {
  const [loading, setLoading] = useState(false)

  async function onFinish(values) {
    try {
      setLoading(true)
      await changePassword({
        oldPassword: values.oldPassword,
        newPassword: values.newPassword
      })
      message.success('密码修改成功')
    } catch (e) {
      // 错误提示已统一处理
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageCard title="修改密码">
      <Form
        layout="vertical"
        onFinish={onFinish}
        style={{ maxWidth: 420 }}
      >
        <Form.Item
          label="原密码"
          name="oldPassword"
          rules={[{ required: true, message: '请输入原密码' }]}
        >
          <Input.Password placeholder="请输入原密码" />
        </Form.Item>
        <Form.Item
          label="新密码"
          name="newPassword"
          rules={[
            { required: true, message: '请输入新密码' },
            { min: 6, message: '密码至少 6 位' }
          ]}
        >
          <Input.Password placeholder="至少 6 位" />
        </Form.Item>
        <Form.Item
          label="确认新密码"
          name="confirmPassword"
          dependencies={['newPassword']}
          rules={[
            { required: true, message: '请确认新密码' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('newPassword') === value) {
                  return Promise.resolve()
                }
                return Promise.reject(new Error('两次输入的密码不一致'))
              }
            })
          ]}
        >
          <Input.Password placeholder="再次输入新密码" />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>
            确认修改
          </Button>
        </Form.Item>
      </Form>
    </PageCard>
  )
}