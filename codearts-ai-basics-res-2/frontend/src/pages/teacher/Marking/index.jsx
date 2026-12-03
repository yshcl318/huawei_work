import React, { useEffect, useState } from 'react'
import {
  Table,
  Button,
  Space,
  Select,
  Tag,
  message,
  Modal,
  Form,
  InputNumber,
  Popconfirm,
  Empty,
  Card,
  Row,
  Col,
  Statistic
} from 'antd'
import { ThunderboltOutlined, CheckCircleOutlined } from '@ant-design/icons'
import PageCard from '../../../components/common/PageCard'
import {
  getExamList,
  autoMarkExam,
  reviewAnswer,
  publishScore
} from '../../../api/exam'
import { getScoreList, getScoreDistribution } from '../../../api/score'
import { EXAM_STATUS_LABEL } from '../../../utils'

/**
 * 教师 - 阅卷管理
 * - 选择考试
 * - 触发自动阅卷
 * - 填空题人工复核改分
 * - 发布成绩
 */
export default function MarkingPage() {
  const [exams, setExams] = useState([])
  const [examId, setExamId] = useState(undefined)
  const [scores, setScores] = useState([])
  const [distribution, setDistribution] = useState(null)
  const [loading, setLoading] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewing, setReviewing] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [form] = Form.useForm()

  // 加载考试列表
  useEffect(() => {
    getExamList({ page: 1, pageSize: 200 }).then((res) => {
      setExams(res?.list || [])
    })
  }, [])

  // 加载某场考试的成绩与分布
  useEffect(() => {
    if (!examId) return
    setLoading(true)
    Promise.allSettled([
      getScoreList(examId),
      getScoreDistribution(examId)
    ]).then(([scoreRes, distRes]) => {
      if (scoreRes.status === 'fulfilled') setScores(scoreRes.value || [])
      else setScores([])
      if (distRes.status === 'fulfilled') setDistribution(distRes.value)
      else setDistribution(null)
    }).finally(() => setLoading(false))
  }, [examId])

  async function handleAutoMark() {
    await autoMarkExam(examId)
    message.success('自动阅卷已完成')
    // 重新加载
    setExamId(examId)
    const [s, d] = await Promise.allSettled([getScoreList(examId), getScoreDistribution(examId)])
    setScores(s.status === 'fulfilled' ? s.value || [] : [])
    setDistribution(d.status === 'fulfilled' ? d.value : null)
  }

  function openReview(record) {
    setReviewing(record)
    form.setFieldsValue({ score: record.score, isCorrect: record.isCorrect })
    setReviewOpen(true)
  }

  async function handleReview() {
    try {
      const values = await form.validateFields()
      setSubmitting(true)
      await reviewAnswer(reviewing.id, values)
      message.success('复核完成')
      setReviewOpen(false)
      // 刷新
      const res = await getScoreList(examId)
      setScores(res || [])
    } catch (e) {
      // 校验失败
    } finally {
      setSubmitting(false)
    }
  }

  async function handlePublishScore() {
    await publishScore(examId)
    message.success('成绩已发布，学生可查看')
  }

  const columns = [
    { title: '答卷ID', dataIndex: 'id', width: 90 },
    { title: '学生ID', dataIndex: 'studentId', width: 90 },
    { title: '题目ID', dataIndex: 'questionId', width: 90 },
    { title: '学生作答', dataIndex: 'studentAnswer', ellipsis: true },
    {
      title: '判分状态',
      dataIndex: 'reviewStatus',
      width: 110,
      render: (s) => {
        const map = { AUTO: { color: 'success', text: '自动判分' }, WAIT_REVIEW: { color: 'warning', text: '待复核' }, REVIEWED: { color: 'processing', text: '已复核' }, PENDING: { color: 'default', text: '待判分' } }
        const m = map[s] || { color: 'default', text: s }
        return <Tag color={m.color}>{m.text}</Tag>
      }
    },
    { title: '得分', dataIndex: 'score', width: 80 },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_, record) =>
        record.reviewStatus === 'WAIT_REVIEW' ? (
          <Button size="small" onClick={() => openReview(record)}>人工复核</Button>
        ) : (
          <span style={{ color: '#999' }}>-</span>
        )
    }
  ]

  return (
    <PageCard
      title="阅卷管理"
      extra={
        <Space>
          <Select
            placeholder="选择考试"
            style={{ width: 240 }}
            value={examId}
            onChange={setExamId}
            options={exams.map((e) => ({ value: e.id, label: `${e.name}（${EXAM_STATUS_LABEL[e.status]}）` }))}
          />
          {examId && (
            <>
              <Popconfirm title="确认对该考试执行自动阅卷？" onConfirm={handleAutoMark}>
                <Button icon={<ThunderboltOutlined />}>自动阅卷</Button>
              </Popconfirm>
              <Popconfirm title="确认发布成绩？发布后学生可查看" onConfirm={handlePublishScore}>
                <Button type="primary" icon={<CheckCircleOutlined />}>发布成绩</Button>
              </Popconfirm>
            </>
          )}
        </Space>
      }
    >
      {!examId ? (
        <Empty description="请先选择一场考试" />
      ) : (
        <>
          {distribution && (
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={6}><Card bordered={false}><Statistic title="平均分" value={distribution.average} precision={1} /></Card></Col>
              <Col span={6}><Card bordered={false}><Statistic title="最高分" value={distribution.maxScore} precision={1} /></Card></Col>
              <Col span={6}><Card bordered={false}><Statistic title="最低分" value={distribution.minScore} precision={1} /></Card></Col>
              <Col span={6}><Card bordered={false}><Statistic title="及格率" value={distribution.passRate} precision={1} suffix="%" /></Card></Col>
            </Row>
          )}
          <Table
            rowKey={(r) => `${r.id}-${r.questionId}`}
            loading={loading}
            columns={columns}
            dataSource={scores}
            pagination={{ pageSize: 10 }}
          />
        </>
      )}

      {/* 人工复核弹窗 */}
      <Modal
        open={reviewOpen}
        title="填空题人工复核"
        onCancel={() => setReviewOpen(false)}
        onOk={handleReview}
        confirmLoading={submitting}
        destroyOnClose
      >
        {reviewing && (
          <Form form={form} layout="vertical">
            <p>学生作答：<b>{reviewing.studentAnswer}</b></p>
            <Form.Item label="本题得分" name="score" rules={[{ required: true, message: '请输入得分' }]}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="是否正确" name="isCorrect" rules={[{ required: true }]}>
              <Select options={[{ value: 1, label: '正确' }, { value: 0, label: '错误' }]} />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </PageCard>
  )
}