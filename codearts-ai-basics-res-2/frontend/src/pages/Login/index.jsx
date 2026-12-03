import React, { useState } from 'react'
import { Card, Form, Input, Button, Typography, Space } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { login } from '../../api/auth'
import { useAuth } from '../../store/auth'

const { Title, Text } = Typography

/**
 * 角色对应默认首页
 */
const HOME_PATH = {
  ADMIN: '/admin/dashboard',
  TEACHER: '/teacher/questions',
  STUDENT: '/student/exams'
}

/**
 * 登录页
 * - 用户名 + 密码登录
 * - 表单校验
 * - 登录成功后按角色自动跳转对应首页
 */
export default function LoginPage() {
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { login: saveLogin } = useAuth()

  async function onFinish(values) {
    try {
      setLoading(true)
      const data = await login(values)
      saveLogin(data)
      const role = data.user?.role
      navigate(HOME_PATH[role] || '/login', { replace: true })
    } catch (e) {
      // 错误提示已在响应拦截器统一处理
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}
    >
      <Card
        style={{ width: 420, borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.15)' }}
        bordered={false}
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <Title level={3} style={{ marginBottom: 4 }}>在线考试系统</Title>
            <Text type="secondary">请登录以继续</Text>
          </div>
          <Form
            name="login"
            onFinish={onFinish}
            size="large"
            initialValues={{ username: '', password: '' }}
          >
            <Form.Item
              name="username"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input prefix={<UserOutlined />} placeholder="用户名" autoComplete="username" />
            </Form.Item>
            <Form.Item
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="密码"
                autoComplete="current-password"
              />
            </Form.Item>
            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" block loading={loading}>
                登录
              </Button>
            </Form.Item>
          </Form>
          <Text type="secondary" style={{ display: 'block', textAlign: 'center', fontSize: 12 }}>
            管理员 admin / 教师 teacher / 学生 student
          </Text>
        </Space>
      </Card>
    </div>
  )
}