import React, { useEffect, useState } from 'react'
import { Row, Col, Card, Statistic, Spin } from 'antd'
import {
  TeamOutlined,
  UserOutlined,
  QuestionCircleOutlined,
  ScheduleOutlined
} from '@ant-design/icons'
import PageCard from '../../../components/common/PageCard'
import { getUserList } from '../../../api/user'
import { getQuestionList } from '../../../api/question'
import { getExamList } from '../../../api/exam'

/**
 * 管理员 - 系统概览 Dashboard
 * 以卡片式布局展示关键数据统计
 */
export default function DashboardPage() {
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    teacherCount: 0,
    studentCount: 0,
    questionCount: 0,
    examCount: 0
  })

  useEffect(() => {
    async function loadStats() {
      try {
        setLoading(true)
        // 并行加载各维度统计
        const [teachers, students, questions, exams] = await Promise.allSettled([
          getUserList({ page: 1, pageSize: 1, role: 'TEACHER' }),
          getUserList({ page: 1, pageSize: 1, role: 'STUDENT' }),
          getQuestionList({ page: 1, pageSize: 1 }),
          getExamList({ page: 1, pageSize: 1 })
        ])
        setStats({
          teacherCount: teachers.status === 'fulfilled' ? teachers.value?.total || 0 : 0,
          studentCount: students.status === 'fulfilled' ? students.value?.total || 0 : 0,
          questionCount: questions.status === 'fulfilled' ? questions.value?.total || 0 : 0,
          examCount: exams.status === 'fulfilled' ? exams.value?.total || 0 : 0
        })
      } finally {
        setLoading(false)
      }
    }
    loadStats()
  }, [])

  const cards = [
    { title: '教师总数', value: stats.teacherCount, icon: <TeamOutlined />, color: '#1890ff' },
    { title: '学生总数', value: stats.studentCount, icon: <UserOutlined />, color: '#52c41a' },
    { title: '题目总数', value: stats.questionCount, icon: <QuestionCircleOutlined />, color: '#faad14' },
    { title: '考试总数', value: stats.examCount, icon: <ScheduleOutlined />, color: '#eb2f96' }
  ]

  return (
    <Spin spinning={loading}>
      <PageCard title="系统概览">
        <Row gutter={[16, 16]}>
          {cards.map((c) => (
            <Col xs={24} sm={12} md={6} key={c.title}>
              <Card bordered={false} style={{ borderRadius: 8 }}>
                <Statistic
                  title={c.title}
                  value={c.value}
                  prefix={c.icon}
                  valueStyle={{ color: c.color }}
                />
              </Card>
            </Col>
          ))}
        </Row>
      </PageCard>

      <PageCard title="系统说明" style={{ marginTop: 16 }}>
        <ul style={{ lineHeight: 2, margin: 0, paddingLeft: 20 }}>
          <li>管理员可在此系统管理用户账号（教师/学生）、查看系统整体数据。</li>
          <li>教师负责题库管理、组卷、发布考试、阅卷与成绩统计。</li>
          <li>学生可参加考试、查询成绩与回顾答卷。</li>
          <li>系统采用 JWT 鉴权与 RBAC 权限模型，按角色分配可访问功能。</li>
        </ul>
      </PageCard>
    </Spin>
  )
}