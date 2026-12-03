import React from 'react'
import { Navigate } from 'react-router-dom'
import { Spin } from 'antd'
import { useAuth } from '../store/auth'

import MainLayout from '../components/Layout'
import LoginPage from '../pages/Login'
import ChangePasswordPage from '../pages/ChangePassword'

// 管理员页面
import DashboardPage from '../pages/admin/Dashboard'
import UserManagePage from '../pages/admin/UserManage'

// 教师页面
import QuestionBankPage from '../pages/teacher/QuestionBank'
import PaperManagePage from '../pages/teacher/PaperManage'
import ExamManagePage from '../pages/teacher/ExamManage'
import MarkingPage from '../pages/teacher/Marking'
import ScoreStatPage from '../pages/teacher/ScoreStat'

// 学生页面
import ExamListPage from '../pages/student/ExamList'
import TakeExamPage from '../pages/student/TakeExam'
import MyScorePage from '../pages/student/MyScore'

/**
 * 角色对应默认首页路径
 */
const HOME_PATH = {
  ADMIN: '/admin/dashboard',
  TEACHER: '/teacher/questions',
  STUDENT: '/student/exams'
}

/**
 * 私有路由守卫：未登录跳转登录页
 */
function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return children
}

/**
 * 角色路由守卫：角色不匹配跳转其默认首页
 */
function RoleRoute({ roles, children }) {
  const { role } = useAuth()
  if (!role || !roles.includes(role)) {
    return <Navigate to={HOME_PATH[role] || '/login'} replace />
  }
  return children
}

/**
 * 根路由重定向：按当前角色跳转对应首页
 */
function RootRedirect() {
  const { isAuthenticated, role } = useAuth()
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return <Navigate to={HOME_PATH[role] || '/login'} replace />
}

/**
 * 路由配置（React Router v6 useRoutes 格式）
 * - /login 公开
 * - 其余路由需登录（PrivateRoute）
 * - 各角色路由区需对应角色（RoleRoute）
 */
export const routes = [
  {
    path: '/login',
    element: <LoginPage />
  },
  {
    path: '/',
    element: <RootRedirect />
  },
  {
    path: '/change-password',
    element: (
      <PrivateRoute>
        <MainLayout />
      </PrivateRoute>
    ),
    children: [
      { index: true, element: <ChangePasswordPage /> }
    ]
  },
  // ===== 管理员路由 =====
  {
    path: '/admin',
    element: (
      <PrivateRoute>
        <RoleRoute roles={['ADMIN']}>
          <MainLayout />
        </RoleRoute>
      </PrivateRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/admin/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'users', element: <UserManagePage /> }
    ]
  },
  // ===== 教师路由 =====
  {
    path: '/teacher',
    element: (
      <PrivateRoute>
        <RoleRoute roles={['TEACHER']}>
          <MainLayout />
        </RoleRoute>
      </PrivateRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/teacher/questions" replace /> },
      { path: 'questions', element: <QuestionBankPage /> },
      { path: 'papers', element: <PaperManagePage /> },
      { path: 'exams', element: <ExamManagePage /> },
      { path: 'marking', element: <MarkingPage /> },
      { path: 'scores', element: <ScoreStatPage /> }
    ]
  },
  // ===== 学生路由 =====
  {
    path: '/student',
    element: (
      <PrivateRoute>
        <RoleRoute roles={['STUDENT']}>
          <MainLayout />
        </RoleRoute>
      </PrivateRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/student/exams" replace /> },
      { path: 'exams', element: <ExamListPage /> },
      { path: 'take-exam/:examId', element: <TakeExamPage /> },
      { path: 'my-scores', element: <MyScorePage /> }
    ]
  },
  // ===== 404 =====
  {
    path: '*',
    element: (
      <div style={{ textAlign: 'center', padding: '80px 0' }}>
        <h1>404</h1>
        <p>页面不存在</p>
        <a href="/">返回首页</a>
      </div>
    )
  }
]