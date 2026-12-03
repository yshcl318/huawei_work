import { useRoutes } from 'react-router-dom'
import { routes } from './router'

// 根组件：根据路由配置渲染对应页面
export default function App() {
  const element = useRoutes(routes)
  return element
}