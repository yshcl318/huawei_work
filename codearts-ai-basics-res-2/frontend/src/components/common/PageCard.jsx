import React from 'react'
import { Card } from 'antd'

/**
 * 通用卡片容器组件
 * 统一页面内容区的卡片式布局风格（简洁美观）
 */
export default function PageCard({ title, extra, children, style, bodyStyle }) {
  return (
    <Card
      title={title}
      extra={extra}
      bordered={false}
      style={{ borderRadius: 8, boxShadow: '0 1px 4px rgba(0,0,0,0.04)', ...style }}
      bodyStyle={bodyStyle}
    >
      {children}
    </Card>
  )
}