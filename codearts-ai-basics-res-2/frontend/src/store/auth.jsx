import React, { createContext, useContext, useState, useCallback } from 'react'
import { storage } from '../utils'

/**
 * 认证状态管理（React Context）
 * - 维护 token 与当前用户信息
 * - 启动时从 localStorage 恢复登录态（断点续登）
 * - 提供 login / logout / updateUser 方法
 */

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => storage.get('token') || null)
  const [user, setUser] = useState(() => storage.get('user') || null)

  // 登录成功后保存 token 与用户信息
  const login = useCallback((loginData) => {
    const { token: t, user: u } = loginData
    storage.set('token', t)
    storage.set('user', u)
    setToken(t)
    setUser(u)
  }, [])

  // 退出登录：清除内存与本地存储
  const logout = useCallback(() => {
    storage.remove('token')
    storage.remove('user')
    setToken(null)
    setUser(null)
  }, [])

  // 更新当前用户信息
  const updateUser = useCallback((u) => {
    storage.set('user', u)
    setUser(u)
  }, [])

  const value = {
    token,
    user,
    role: user?.role || null,
    isAuthenticated: !!token,
    login,
    logout,
    updateUser
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// 自定义 Hook：获取认证上下文
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth 必须在 AuthProvider 内使用')
  }
  return ctx
}