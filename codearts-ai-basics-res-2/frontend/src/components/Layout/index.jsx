import React, { useMemo } from 'react'
import { Layout, Menu, Avatar, Dropdown, Space, theme } from 'antd'
import {
  DashboardOutlined,
  TeamOutlined,
  QuestionCircleOutlined,
  FileTextOutlined,
  ScheduleOutlined,
  AuditOutlined,
  BarChartOutlined,
  FormOutlined,
  UserOutlined,
  LogoutOutlined,
  KeyOutlined
} from '@ant-design/icons'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../store/auth'
import { ROLE_LABEL } from '../../utils'

const { Header, Sider, Content } = Layout

/**
 * 按角色生成侧边栏菜单项
 */
function useMenuItems(role) {
  return useMemo(() => {
    if (role === 'ADMIN') {
      return [
        { key: '/admin/dashboard', icon: <DashboardOutlined />, label: '系统概览' },
        { key: '/admin/users', icon: <TeamOutlined />, label: '用户管理' }
      ]
    }
    if (role === 'TEACHER') {
      return [
        { key: '/teacher/questions', icon: <QuestionCircleOutlined />, label: '题库管理' },
        { key: '/teacher/papers', icon: <FileTextOutlined />, label: '试卷管理' },
        { key: '/teacher/exams', icon: <ScheduleOutlined />, label: '考试管理' },
        { key: '/teacher/marking', icon: <AuditOutlined />, label: '阅卷管理' },
        { key: '/teacher/scores', icon: <BarChartOutlined />, label: '成绩统计' }
      ]
    }
    if (role === 'STUDENT') {
      return [
        { key: '/student/exams', icon: <FormOutlined />, label: '考试列表' },
        { key: '/student/my-scores', icon: <BarChartOutlined />, label: '我的成绩' }
      ]
    }
    return []
  }, [role])
}

/**
 * 主布局组件
 * - 左侧边栏：按角色渲染菜单
 * - 顶部头部：用户信息、修改密码、退出登录
 * - 内容区：Outlet 渲染子路由
 */
export default function MainLayout() {
  const { user, role, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const items = useMenuItems(role)
  const { token: themeToken } = theme.useToken()

  function handleMenuClick({ key }) {
    navigate(key)
  }

  async function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  const dropdownItems = {
    items: [
      {
        key: 'profile',
        icon: <UserOutlined />,
        label: '个人信息',
        onClick: () => navigate('/change-password')
      },
      {
        key: 'password',
        icon: <KeyOutlined />,
        label: '修改密码',
        onClick: () => navigate('/change-password')
      },
      { type: 'divider' },
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: '退出登录',
        onClick: handleLogout
      }
    ]
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        breakpoint="lg"
        collapsedWidth="0"
        style={{ background: '#fff' }}
        width={220}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 600,
            fontSize: 18,
            color: themeToken.colorPrimary
          }}
        >
          在线考试系统
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={items}
          onClick={handleMenuClick}
          style={{ borderInlineEnd: 'none' }}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
          }}
        >
          <Dropdown menu={dropdownItems} placement="bottomRight">
            <Space style={{ cursor: 'pointer' }}>
              <Avatar style={{ backgroundColor: themeToken.colorPrimary }} icon={<UserOutlined />} />
              <span>{user?.realName || user?.username || '用户'}</span>
              <span style={{ color: themeToken.colorTextSecondary }}>
                ({ROLE_LABEL[role] || role})
              </span>
            </Space>
          </Dropdown>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}