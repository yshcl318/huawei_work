import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import App from './App'
import { AuthProvider } from './store/auth'
import 'antd/dist/reset.css'

// 应用入口
// - BrowserRouter 提供 HTML5 history 路由
// - AuthProvider 提供全局认证状态 (React Context)
// - ConfigProvider 注入 Ant Design 中文语言包
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ConfigProvider locale={zhCN}>
          <App />
        </ConfigProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)