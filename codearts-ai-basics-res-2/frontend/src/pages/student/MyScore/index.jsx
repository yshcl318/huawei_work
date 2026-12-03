import React, { useEffect, useState, useCallback } from 'react'
import {
  Table,
  Tabs,
  Tag,
  Button,
  Modal,
  Descriptions,
  Empty,
  Card,
  Row,
  Col,
  Statistic
} from 'antd'
import { EyeOutlined } from '@ant-design/icons'
import PageCard from '../../../components/common/PageCard'
import {
  getMyScores,
  getMyScoreDetail,
  getMyExamRecords,
  getMyExamReview
} from '../../../api/score'
import { RECORD_STATUS_LABEL, formatDateTime } from '../../../utils'

const RECORD_STATUS_COLOR = {
  NOT_STARTED: 'default',
  IN_PROGRESS: 'processing',
  SUBMITTED: 'warning',
  MARKED: 'success'
}

/**
 * 学生 - 我的成绩
 * - Tab1：成绩列表（已发布成绩汇总）
 * - Tab2：考试记录（历史考试记录）
 * - 成绩详情：得分与逐题对错
 * - 答卷回顾：完整答卷与标准答案对照
 */
export default function MyScorePage() {
  return (
    <PageCard title="我的成绩">
      <Tabs
        items={[
          { key: 'scores', label: '成绩列表', children: <ScoreListTab /> },
          { key: 'records', label: '考试记录', children: <RecordListTab /> }
        ]}
      />
    </PageCard>
  )
}

// ===== 成绩列表 Tab =====
function ScoreListTab() {
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState({ page: 1, pageSize: 10 })
  const [detailOpen, setDetailOpen] = useState(false)
  const [detail, setDetail] = useState(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getMyScores(query)
      setData(res?.list || [])
      setTotal(res?.total || 0)
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function viewDetail(examId) {
    const res = await getMyScoreDetail(examId)
    setDetail(res)
    setDetailOpen(true)
  }

  const columns = [
    { title: '考试ID', dataIndex: 'examId', width: 90 },
    { title: '考试名称', dataIndex: 'examName' },
    { title: '总分', dataIndex: 'totalScore', width: 90, render: (v) => <b>{v}</b> },
    { title: '客观题', dataIndex: 'objectiveScore', width: 100 },
    { title: '主观题', dataIndex: 'subjectiveScore', width: 100 },
    {
      title: '排名',
      dataIndex: 'rankInExam',
      width: 80,
      render: (v) => (v ? `第${v}名` : '-')
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => viewDetail(record.examId)}>详情</Button>
      )
    }
  ]

  return (
    <>
      <Table
        rowKey={(r) => r.examId}
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) => setQuery((q) => ({ ...q, page, pageSize }))
        }}
      />
      <Modal open={detailOpen} title="成绩详情" onCancel={() => setDetailOpen(false)} footer={null} width={640}>
        {detail && (
          <>
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={8}><Card bordered={false}><Statistic title="总分" value={detail.totalScore} /></Card></Col>
              <Col span={8}><Card bordered={false}><Statistic title="客观题" value={detail.objectiveScore} /></Card></Col>
              <Col span={8}><Card bordered={false}><Statistic title="主观题" value={detail.subjectiveScore} /></Card></Col>
            </Row>
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="排名">{detail.rankInExam ? `第${detail.rankInExam}名` : '-'}</Descriptions.Item>
            </Descriptions>
            {detail.answers?.length > 0 && (
              <>
                <h4 style={{ marginTop: 16 }}>逐题对错</h4>
                {detail.answers.map((a, idx) => (
                  <div key={idx} style={{ marginBottom: 8 }}>
                    <Tag color={a.isCorrect ? 'success' : 'error'}>第{idx + 1}题</Tag>
                    <span>你的答案：{a.studentAnswer || '未作答'}</span>
                    {a.isCorrect === 0 && <span style={{ marginLeft: 12, color: '#52c41a' }}>正确答案：{a.correctAnswer}</span>}
                    <span style={{ marginLeft: 12 }}>得分：{a.score}</span>
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </Modal>
    </>
  )
}

// ===== 考试记录 Tab =====
function RecordListTab() {
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState({ page: 1, pageSize: 10 })
  const [reviewOpen, setReviewOpen] = useState(false)
  const [review, setReview] = useState(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getMyExamRecords(query)
      setData(res?.list || [])
      setTotal(res?.total || 0)
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function viewReview(examId) {
    const res = await getMyExamReview(examId)
    setReview(res)
    setReviewOpen(true)
  }

  const columns = [
    { title: '考试ID', dataIndex: 'examId', width: 90 },
    { title: '考试名称', dataIndex: 'examName' },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (s) => <Tag color={RECORD_STATUS_COLOR[s]}>{RECORD_STATUS_LABEL[s] || s}</Tag>
    },
    { title: '开始时间', dataIndex: 'startTime', width: 170, render: (t) => formatDateTime(t) },
    { title: '交卷时间', dataIndex: 'submitTime', width: 170, render: (t) => formatDateTime(t) },
    { title: '切屏次数', dataIndex: 'switchCount', width: 100 },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => viewReview(record.examId)}>答卷回顾</Button>
      )
    }
  ]

  return (
    <>
      <Table
        rowKey={(r) => r.examId || r.id}
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) => setQuery((q) => ({ ...q, page, pageSize }))
        }}
      />
      <Modal open={reviewOpen} title="答卷回顾" onCancel={() => setReviewOpen(false)} footer={null} width={720}>
        {review ? (
          review.questions?.length > 0 ? (
            review.questions.map((q, idx) => {
              const ans = review.answerMap?.[q.id]
              return (
                <Card key={idx} size="small" style={{ marginBottom: 8 }} title={`第 ${idx + 1} 题`}>
                  <p>{q.content}</p>
                  <p>你的答案：<b>{ans || '未作答'}</b></p>
                  <p>标准答案：<span style={{ color: '#52c41a' }}>{q.answer}</span></p>
                  {ans !== undefined && (
                    <Tag color={ans === q.answer ? 'success' : 'error'}>
                      {ans === q.answer ? '正确' : '错误'}
                    </Tag>
                  )}
                </Card>
              )
            })
          ) : <Empty description="暂无答卷数据" />
        ) : null}
      </Modal>
    </>
  )
}