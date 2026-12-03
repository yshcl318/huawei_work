import React, { useEffect, useState, useCallback } from 'react'
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Tag,
  message,
  Popconfirm,
  Descriptions,
  Statistic,
  Row,
  Col,
  Card
} from 'antd'
import { PlusOutlined, EyeOutlined, FieldTimeOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import PageCard from '../../../components/common/PageCard'
import {
  getExamList,
  publishExam,
  getExamDetail,
  monitorExam,
  forceSubmit,
  extendExamTime
} from '../../../api/exam'
import { getPaperList } from '../../../api/paper'
import { EXAM_STATUS_LABEL } from '../../../utils'

const STATUS_COLOR = {
  NOT_STARTED: 'default',
  IN_PROGRESS: 'processing',
  FINISHED: 'success'
}

/**
 * 教师 - 考试管理
 * - 考试列表
 * - 发布考试（试卷/班级/起止时间/时长/防作弊参数）
 * - 考试监控（在线/已交卷/总人数）
 * - 强制交卷 / 延长考试时间
 */
export default function ExamManagePage() {
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState({ page: 1, pageSize: 10 })
  const [publishOpen, setPublishOpen] = useState(false)
  const [monitorOpen, setMonitorOpen] = useState(false)
  const [monitorData, setMonitorData] = useState(null)
  const [extendOpen, setExtendOpen] = useState(false)
  const [extendId, setExtendId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [papers, setPapers] = useState([])
  const [form] = Form.useForm()
  const [extendForm] = Form.useForm()

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getExamList(query)
      setData(res?.list || [])
      setTotal(res?.total || 0)
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (publishOpen) {
      getPaperList({ page: 1, pageSize: 200 }).then((res) => setPapers(res?.list || []))
    }
  }, [publishOpen])

  async function handlePublish() {
    try {
      const values = await form.validateFields()
      const payload = {
        ...values,
        startTime: values.timeRange[0].toISOString(),
        endTime: values.timeRange[1].toISOString()
      }
      delete payload.timeRange
      setSubmitting(true)
      await publishExam(payload)
      message.success('考试发布成功')
      setPublishOpen(false)
      form.resetFields()
      loadData()
    } catch (e) {
      // 校验或请求失败
    } finally {
      setSubmitting(false)
    }
  }

  async function viewMonitor(id) {
    const res = await monitorExam(id)
    setMonitorData({ id, ...res })
    setMonitorOpen(true)
  }

  async function handleForceSubmit(examId, studentId) {
    await forceSubmit(examId, studentId)
    message.success('已强制交卷')
    viewMonitor(examId)
  }

  function openExtend(id) {
    setExtendId(id)
    extendForm.resetFields()
    setExtendOpen(true)
  }

  async function handleExtend() {
    try {
      const values = await extendForm.validateFields()
      await extendExamTime(extendId, values.extendMinutes)
      message.success('考试时间已延长')
      setExtendOpen(false)
      loadData()
    } catch (e) {
      // 校验失败
    }
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: '考试名称', dataIndex: 'name' },
    { title: '试卷ID', dataIndex: 'paperId', width: 90 },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (s) => <Tag color={STATUS_COLOR[s]}>{EXAM_STATUS_LABEL[s]}</Tag>
    },
    { title: '时长(分钟)', dataIndex: 'durationMinutes', width: 110 },
    { title: '开始时间', dataIndex: 'startTime', width: 170, render: (t) => t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '-' },
    { title: '结束时间', dataIndex: 'endTime', width: 170, render: (t) => t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '-' },
    {
      title: '操作',
      key: 'action',
      width: 240,
      render: (_, record) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => viewMonitor(record.id)}>监控</Button>
          {record.status === 'IN_PROGRESS' && (
            <Button size="small" icon={<FieldTimeOutlined />} onClick={() => openExtend(record.id)}>延时</Button>
          )}
        </Space>
      )
    }
  ]

  return (
    <PageCard
      title="考试管理"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setPublishOpen(true)}>发布考试</Button>
      }
    >
      <Table
        rowKey="id"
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

      {/* 发布考试弹窗 */}
      <Modal
        open={publishOpen}
        title="发布考试"
        onCancel={() => setPublishOpen(false)}
        onOk={handlePublish}
        confirmLoading={submitting}
        destroyOnClose
        width={640}
      >
        <Form form={form} layout="vertical" initialValues={{ allowSwitchScreen: 1, maxSwitchCount: 3, randomOrder: 0 }}>
          <Form.Item label="考试名称" name="name" rules={[{ required: true, message: '请输入考试名称' }]}>
            <Input placeholder="如：2024春季数据结构期中考试" />
          </Form.Item>
          <Form.Item label="选择试卷" name="paperId" rules={[{ required: true, message: '请选择试卷' }]}>
            <Select
              options={papers.map((p) => ({ value: p.id, label: `${p.name}（总分${p.totalScore}）` }))}
              placeholder="选择已创建的试卷"
            />
          </Form.Item>
          <Form.Item label="适用班级ID（逗号分隔）" name="classIds" rules={[{ required: true, message: '请输入班级' }]}>
            <Input placeholder="如：1,2,3" />
          </Form.Item>
          <Form.Item label="起止时间" name="timeRange" rules={[{ required: true, message: '请选择起止时间' }]}>
            <DatePicker.RangePicker showTime format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="考试时长（分钟）" name="durationMinutes" rules={[{ required: true, message: '请输入时长' }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Space>
            <Form.Item label="允许切屏" name="allowSwitchScreen">
              <Select options={[{ value: 1, label: '允许' }, { value: 0, label: '禁止' }]} style={{ width: 100 }} />
            </Form.Item>
            <Form.Item label="最大切屏次数" name="maxSwitchCount">
              <InputNumber min={0} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item label="题目乱序" name="randomOrder">
              <Select options={[{ value: 1, label: '是' }, { value: 0, label: '否' }]} style={{ width: 100 }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      {/* 考试监控弹窗 */}
      <Modal
        open={monitorOpen}
        title="考试实时监控"
        onCancel={() => setMonitorOpen(false)}
        footer={null}
        width={640}
      >
        {monitorData && (
          <>
            <Row gutter={16}>
              <Col span={8}>
                <Card bordered={false}>
                  <Statistic title="在线人数" value={monitorData.onlineCount || 0} />
                </Card>
              </Col>
              <Col span={8}>
                <Card bordered={false}>
                  <Statistic title="已交卷" value={monitorData.submittedCount || 0} />
                </Card>
              </Col>
              <Col span={8}>
                <Card bordered={false}>
                  <Statistic title="总人数" value={monitorData.totalCount || 0} />
                </Card>
              </Col>
            </Row>
            <div style={{ marginTop: 16 }}>
              <p>如需对某位学生强制交卷，请输入学生ID：</p>
              <Space.Compact style={{ width: '100%' }}>
                <Input.Search
                  placeholder="输入学生ID"
                  enterButton="强制交卷"
                  onSearch={(val) => val && handleForceSubmit(monitorData.id, Number(val))}
                />
              </Space.Compact>
            </div>
          </>
        )}
      </Modal>

      {/* 延长考试时间弹窗 */}
      <Modal
        open={extendOpen}
        title="延长考试时间"
        onCancel={() => setExtendOpen(false)}
        onOk={handleExtend}
        destroyOnClose
      >
        <Form form={extendForm} layout="vertical">
          <Form.Item label="延长分钟数" name="extendMinutes" rules={[{ required: true, message: '请输入延长分钟数' }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </PageCard>
  )
}