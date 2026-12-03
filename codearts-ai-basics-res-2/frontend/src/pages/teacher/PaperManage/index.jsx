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
  Tag,
  message,
  Popconfirm,
  Descriptions,
  Divider
} from 'antd'
import { PlusOutlined, ThunderboltOutlined, EyeOutlined } from '@ant-design/icons'
import PageCard from '../../../components/common/PageCard'
import {
  getPaperList,
  getPaperDetail,
  createManualPaper,
  createRandomPaper,
  deletePaper
} from '../../../api/paper'
import { getQuestionList } from '../../../api/question'
import { QUESTION_TYPE_LABEL } from '../../../utils'

const TYPE_OPTIONS = [
  { value: 'SINGLE', label: '单选题' },
  { value: 'MULTIPLE', label: '多选题' },
  { value: 'JUDGE', label: '判断题' },
  { value: 'FILL', label: '填空题' }
]

/**
 * 教师 - 试卷管理
 * - 试卷列表
 * - 手动组卷（从题库挑选题目并配置分值）
 * - 随机组卷（按题型/数量/难度/知识点规则抽题）
 * - 试卷详情预览 / 删除
 */
export default function PaperManagePage() {
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState({ page: 1, pageSize: 10 })
  const [manualOpen, setManualOpen] = useState(false)
  const [randomOpen, setRandomOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [manualForm] = Form.useForm()
  const [randomForm] = Form.useForm()

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getPaperList(query)
      setData(res?.list || [])
      setTotal(res?.total || 0)
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    loadData()
  }, [loadData])

  // 手动组卷：加载题目供挑选
  const [questionChoices, setQuestionChoices] = useState([])
  useEffect(() => {
    if (manualOpen) {
      getQuestionList({ page: 1, pageSize: 200 }).then((res) => {
        setQuestionChoices(res?.list || [])
      })
    }
  }, [manualOpen])

  async function handleManualSubmit() {
    try {
      const values = await manualForm.validateFields()
      setSubmitting(true)
      await createManualPaper(values)
      message.success('手动组卷成功')
      setManualOpen(false)
      manualForm.resetFields()
      loadData()
    } catch (e) {
      // 校验或请求失败
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRandomSubmit() {
    try {
      const values = await randomForm.validateFields()
      setSubmitting(true)
      await createRandomPaper(values)
      message.success('随机组卷成功')
      setRandomOpen(false)
      randomForm.resetFields()
      loadData()
    } catch (e) {
      // 校验或请求失败
    } finally {
      setSubmitting(false)
    }
  }

  async function viewDetail(id) {
    const res = await getPaperDetail(id)
    setDetail(res)
    setDetailOpen(true)
  }

  async function handleDelete(id) {
    await deletePaper(id)
    message.success('删除成功')
    loadData()
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: '试卷名称', dataIndex: 'name' },
    { title: '总分', dataIndex: 'totalScore', width: 90 },
    {
      title: '组卷方式',
      dataIndex: 'buildMode',
      width: 110,
      render: (m) => (
        <Tag color={m === 'MANUAL' ? 'blue' : 'purple'}>
          {m === 'MANUAL' ? '手动组卷' : '随机组卷'}
        </Tag>
      )
    },
    {
      title: '发布状态',
      dataIndex: 'isPublished',
      width: 100,
      render: (p) => (p === 1 ? <Tag color="success">已发布</Tag> : <Tag>未发布</Tag>)
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      render: (_, record) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => viewDetail(record.id)}>预览</Button>
          <Popconfirm title="确认删除该试卷？" onConfirm={() => handleDelete(record.id)}>
            <Button size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <PageCard
      title="试卷管理"
      extra={
        <Space>
          <Button icon={<PlusOutlined />} onClick={() => setManualOpen(true)}>手动组卷</Button>
          <Button type="primary" icon={<ThunderboltOutlined />} onClick={() => setRandomOpen(true)}>随机组卷</Button>
        </Space>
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

      {/* 手动组卷弹窗 */}
      <Modal
        open={manualOpen}
        title="手动组卷"
        onCancel={() => setManualOpen(false)}
        onOk={handleManualSubmit}
        confirmLoading={submitting}
        destroyOnClose
        width={680}
      >
        <Form form={manualForm} layout="vertical" initialValues={{ questions: [] }}>
          <Form.Item label="试卷名称" name="name" rules={[{ required: true, message: '请输入试卷名称' }]}>
            <Input placeholder="如：数据结构期中试卷" />
          </Form.Item>
          <Form.List name="questions">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                    <Form.Item {...field} name={[field.name, 'questionId']} noStyle rules={[{ required: true, message: '选择题目' }]}>
                      <Select
                        style={{ width: 360 }}
                        placeholder="选择题库中的题目"
                        options={questionChoices.map((q) => ({
                          value: q.id,
                          label: `[${QUESTION_TYPE_LABEL[q.type]}] ${q.content?.slice(0, 30)}...`
                        }))}
                      />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'score']} noStyle rules={[{ required: true, message: '分值' }]}>
                      <InputNumber placeholder="分值" min={0} style={{ width: 100 }} />
                    </Form.Item>
                    <Button danger size="small" onClick={() => remove(field.name)}>移除</Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ questionId: undefined, score: 5 })} block icon={<PlusOutlined />}>
                  添加题目
                </Button>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>

      {/* 随机组卷弹窗 */}
      <Modal
        open={randomOpen}
        title="随机组卷"
        onCancel={() => setRandomOpen(false)}
        onOk={handleRandomSubmit}
        confirmLoading={submitting}
        destroyOnClose
        width={680}
      >
        <Form form={randomForm} layout="vertical" initialValues={{ rules: [] }}>
          <Form.Item label="试卷名称" name="name" rules={[{ required: true, message: '请输入试卷名称' }]}>
            <Input placeholder="如：数据结构随机卷A" />
          </Form.Item>
          <Divider>抽题规则</Divider>
          <Form.List name="rules">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap style={{ marginBottom: 8 }}>
                    <Form.Item {...field} name={[field.name, 'type']} noStyle rules={[{ required: true }]}>
                      <Select style={{ width: 110 }} options={TYPE_OPTIONS} placeholder="题型" />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'count']} noStyle rules={[{ required: true }]}>
                      <InputNumber placeholder="数量" min={1} style={{ width: 90 }} />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'difficulty']} noStyle>
                      <Select
                        style={{ width: 100 }}
                        allowClear
                        placeholder="难度"
                        options={[{ value: 1, label: '简单' }, { value: 2, label: '中等' }, { value: 3, label: '困难' }]}
                      />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'knowledgePoint']} noStyle>
                      <Input style={{ width: 140 }} placeholder="知识点" />
                    </Form.Item>
                    <Button danger size="small" onClick={() => remove(field.name)}>移除</Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({})} block icon={<PlusOutlined />}>
                  添加抽题规则
                </Button>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>

      {/* 试卷详情预览 */}
      <Modal
        open={detailOpen}
        title="试卷详情"
        onCancel={() => setDetailOpen(false)}
        footer={null}
        width={720}
      >
        {detail && (
          <>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="试卷名称">{detail.name}</Descriptions.Item>
              <Descriptions.Item label="总分">{detail.totalScore}</Descriptions.Item>
              <Descriptions.Item label="组卷方式">{detail.buildMode === 'MANUAL' ? '手动' : '随机'}</Descriptions.Item>
              <Descriptions.Item label="题目数量">{detail.questions?.length || 0}</Descriptions.Item>
            </Descriptions>
            <Divider />
            {(detail.questions || []).map((q, idx) => (
              <div key={idx} style={{ marginBottom: 12 }}>
                <Space>
                  <Tag color="blue">第 {idx + 1} 题</Tag>
                  <span>题目ID：{q.questionId}</span>
                  <span>分值：{q.score}</span>
                </Space>
              </div>
            ))}
          </>
        )}
      </Modal>
    </PageCard>
  )
}