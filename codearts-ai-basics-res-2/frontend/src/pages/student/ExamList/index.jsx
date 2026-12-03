import React, { useEffect, useState, useCallback } from 'react'
import { Card, Row, Col, Button, Tag, Empty, Spin, Space, message } from 'antd'
import { ClockCircleOutlined, TeamOutlined, PlayCircleOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import PageCard from '../../../components/common/PageCard'
import { getExamList } from '../../../api/exam'
import { EXAM_STATUS_LABEL } from '../../../utils'

const STATUS_COLOR = {
  NOT_STARTED: 'default',
  IN_PROGRESS: 'processing',
  FINISHED: 'success'
}

/**
 * 学生 - 考试列表
 * - 展示可参加的考试（卡片式布局）
 * - 进行中的考试可点击进入答题
 */
export default function ExamListPage() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getExamList({ page: 1, pageSize: 100 })
      setData(res?.list || [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  function handleEnter(exam) {
    if (exam.status !== 'IN_PROGRESS') {
      message.warning('该考试当前不可进入')
      return
    }
    navigate(`/student/take-exam/${exam.id}`)
  }

  return (
    <PageCard title="考试列表">
      <Spin spinning={loading}>
        {data.length === 0 && !loading ? (
          <Empty description="暂无可参加的考试" />
        ) : (
          <Row gutter={[16, 16]}>
            {data.map((exam) => (
              <Col xs={24} sm={12} md={8} key={exam.id}>
                <Card
                  bordered={false}
                  style={{ borderRadius: 8, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}
                  actions={[
                    <Button
                      type="link"
                      icon={<PlayCircleOutlined />}
                      disabled={exam.status !== 'IN_PROGRESS'}
                      onClick={() => handleEnter(exam)}
                    >
                      {exam.status === 'IN_PROGRESS' ? '进入考试' : EXAM_STATUS_LABEL[exam.status]}
                    </Button>
                  ]}
                >
                  <Card.Meta
                    title={<Space>{exam.name}<Tag color={STATUS_COLOR[exam.status]}>{EXAM_STATUS_LABEL[exam.status]}</Tag></Space>}
                    description={
                      <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        <span><ClockCircleOutlined /> 时长：{exam.durationMinutes} 分钟</span>
                        <span>开始：{exam.startTime ? dayjs(exam.startTime).format('MM-DD HH:mm') : '-'}</span>
                        <span>结束：{exam.endTime ? dayjs(exam.endTime).format('MM-DD HH:mm') : '-'}</span>
                        <span><TeamOutlined /> 试卷ID：{exam.paperId}</span>
                      </Space>
                    }
                  />
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Spin>
    </PageCard>
  )
}