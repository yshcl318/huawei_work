import React, { useEffect, useState, useCallback } from 'react'
import {
  Table,
  Button,
  Space,
  Input,
  Select,
  Modal,
  Form,
  Tag,
  Upload,
  message,
  Popconfirm,
  Divider,
  Card
} from 'antd'
import {
  PlusOutlined,
  UploadOutlined,
  DeleteOutlined,
  BankOutlined
} from '@ant-design/icons'
import PageCard from '../../../components/common/PageCard'
import {
  getQuestionList,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  importQuestions,
  getQuestionBanks,
  createQuestionBank,
  deleteQuestionBank
} from '../../../api/question'
import {
  QUESTION_TYPE_LABEL,
  DIFFICULTY_LABEL
} from '../../../utils'

const TYPE_OPTIONS = [
  { value: 'SINGLE', label: '单选题' },
  { value: 'MULTIPLE', label: '多选题' },
  { value: 'JUDGE', label: '判断题' },
  { value: 'FILL', label: '填空题' }
]
const DIFFICULTY_OPTIONS = [
  { value: 1, label: '简单' },
  { value: 2, label: '中等' },
  { value: 3, label: '困难' }
]
const TYPE_COLOR = { SINGLE: 'blue', MULTIPLE: 'purple', JUDGE: 'cyan', FILL: 'orange' }
const DIFF_COLOR = { 1: 'success', 2: 'warning', 3: 'error' }

/**
 * 教师 - 题库管理
 * - 题库列表（新增/删除题库）
 * - 题目列表（分页 + 题型/难度/知识点/关键字筛选）
 * - 新增/编辑/删除题目（支持四种题型，选项动态编辑）
 * - 批量导入题目
 */
export default function QuestionBankPage() {
  const [banks, setBanks] = useState([])
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState({
    page: 1,
    pageSize: 10,
    bankId: undefined,
    type: undefined,
    difficulty: undefined,
    knowledgePoint: '',
    keyword: ''
  })
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [form] = Form.useForm()
  const [bankModalOpen, setBankModalOpen] = useState(false)
  const [bankForm] = Form.useForm()

  const loadBanks = useCallback(async () => {
    try {
      const res = await getQuestionBanks()
      setBanks(res || [])
    } catch {
      setBanks([])
    }
  }, [])

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getQuestionList(query)
      setData(res?.list || [])
      setTotal(res?.total || 0)
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    loadBanks()
  }, [loadBanks])

  useEffect(() => {
    loadData()
  }, [loadData])

  // ===== 题目新增/编辑 =====
  function openCreate() {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({ type: 'SINGLE', difficulty: 1, score: 5, options: ['', '', '', ''] })
    setModalOpen(true)
  }

  function openEdit(record) {
    setEditing(record)
    form.setFieldsValue({
      bankId: record.bankId,
      type: record.type,
      content: record.content,
      options: record.options || [],
      answer: record.answer,
      score: record.score,
      difficulty: record.difficulty,
      knowledgePoint: record.knowledgePoint
    })
    setModalOpen(true)
  }

  async function handleSubmit() {
    try {
      const values = await form.validateFields()
      // 清理空选项
      if (Array.isArray(values.options)) {
        values.options = values.options.filter((o) => o && o.trim())
      }
      setSubmitting(true)
      if (editing) {
        await updateQuestion(editing.id, values)
        message.success('修改成功')
      } else {
        await createQuestion(values)
        message.success('新增成功')
      }
      setModalOpen(false)
      loadData()
    } catch (e) {
      // 校验或请求失败
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id) {
    await deleteQuestion(id)
    message.success('删除成功')
    loadData()
  }

  async function handleImport(file) {
    try {
      await importQuestions(file, query.bankId)
      message.success('导入完成')
      loadData()
    } catch (e) {
      // 错误提示已统一处理
    }
    return false
  }

  // ===== 题库管理 =====
  async function handleCreateBank() {
    try {
      const values = await bankForm.validateFields()
      await createQuestionBank(values)
      message.success('题库创建成功')
      setBankModalOpen(false)
      bankForm.resetFields()
      loadBanks()
    } catch (e) {
      // 校验失败
    }
  }

  async function handleDeleteBank(id) {
    await deleteQuestionBank(id)
    message.success('题库已删除')
    loadBanks()
    if (query.bankId === id) setQuery((q) => ({ ...q, bankId: undefined, page: 1 }))
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    {
      title: '题型',
      dataIndex: 'type',
      render: (t) => <Tag color={TYPE_COLOR[t]}>{QUESTION_TYPE_LABEL[t]}</Tag>
    },
    {
      title: '题干',
      dataIndex: 'content',
      ellipsis: true,
      render: (c) => <span dangerouslySetInnerHTML={{ __html: c }} />
    },
    { title: '分值', dataIndex: 'score', width: 80 },
    {
      title: '难度',
      dataIndex: 'difficulty',
      width: 90,
      render: (d) => <Tag color={DIFF_COLOR[d]}>{DIFFICULTY_LABEL[d]}</Tag>
    },
    { title: '知识点', dataIndex: 'knowledgePoint', width: 140, ellipsis: true },
    {
      title: '操作',
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Space>
          <Button size="small" onClick={() => openEdit(record)}>编辑</Button>
          <Popconfirm title="确认删除该题目？" onConfirm={() => handleDelete(record.id)}>
            <Button size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  // 当前题型是否需要选项
  const currentType = Form.useWatch('type', form)
  const needOptions = currentType === 'SINGLE' || currentType === 'MULTIPLE' || currentType === 'JUDGE'

  return (
    <PageCard
      title="题库管理"
      extra={
        <Space>
          <Button icon={<BankOutlined />} onClick={() => setBankModalOpen(true)}>新建题库</Button>
          <Upload beforeUpload={handleImport} showUploadList={false} accept=".xlsx,.xls">
            <Button icon={<UploadOutlined />}>批量导入</Button>
          </Upload>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新增题目</Button>
        </Space>
      }
    >
      {/* 题库列表 */}
      <Card size="small" title="题库" style={{ marginBottom: 16 }} bordered={false}>
        <Space wrap>
          {banks.map((b) => (
            <Space key={b.id}>
              <Tag
                color={query.bankId === b.id ? 'processing' : 'default'}
                style={{ cursor: 'pointer', padding: '2px 8px' }}
                onClick={() => setQuery((q) => ({ ...q, bankId: b.id, page: 1 }))}
              >
                {b.name}
              </Tag>
              <Popconfirm title="删除该题库？" onConfirm={() => handleDeleteBank(b.id)}>
                <DeleteOutlined style={{ color: '#999', cursor: 'pointer' }} />
              </Popconfirm>
            </Space>
          ))}
          {banks.length === 0 && <span style={{ color: '#999' }}>暂无题库，请先新建题库</span>}
          {query.bankId && (
            <Button size="small" type="link" onClick={() => setQuery((q) => ({ ...q, bankId: undefined, page: 1 }))}>
              清除筛选
            </Button>
          )}
        </Space>
      </Card>

      {/* 筛选区 */}
      <Space style={{ marginBottom: 16 }} wrap>
        <Select
          allowClear
          placeholder="题型"
          style={{ width: 120 }}
          options={TYPE_OPTIONS}
          value={query.type}
          onChange={(v) => setQuery((q) => ({ ...q, type: v, page: 1 }))}
        />
        <Select
          allowClear
          placeholder="难度"
          style={{ width: 120 }}
          options={DIFFICULTY_OPTIONS}
          value={query.difficulty}
          onChange={(v) => setQuery((q) => ({ ...q, difficulty: v, page: 1 }))}
        />
        <Input.Search
          allowClear
          placeholder="知识点"
          style={{ width: 160 }}
          onSearch={(v) => setQuery((q) => ({ ...q, knowledgePoint: v, page: 1 }))}
        />
        <Input.Search
          allowClear
          placeholder="关键字"
          style={{ width: 160 }}
          onSearch={(v) => setQuery((q) => ({ ...q, keyword: v, page: 1 }))}
        />
      </Space>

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

      {/* 新增/编辑题目弹窗 */}
      <Modal
        open={modalOpen}
        title={editing ? '编辑题目' : '新增题目'}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        confirmLoading={submitting}
        destroyOnClose
        width={680}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="所属题库" name="bankId" rules={[{ required: true, message: '请选择题库' }]}>
            <Select options={banks.map((b) => ({ value: b.id, label: b.name }))} placeholder="选择题库" />
          </Form.Item>
          <Form.Item label="题型" name="type" rules={[{ required: true }]}>
            <Select options={TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item label="题干" name="content" rules={[{ required: true, message: '请输入题干' }]}>
            <Input.TextArea rows={3} placeholder="输入题干内容" />
          </Form.Item>
          {needOptions && (
            <Form.List name="options">
              {(fields, { add, remove }) => (
                <>
                  {fields.map((field) => (
                    <Form.Item key={field.key} label={`选项 ${String.fromCharCode(65 + field.name)}`}>
                      <Space>
                        <Form.Item {...field} noStyle rules={[{ required: true, message: '请输入选项内容' }]}>
                          <Input style={{ width: 400 }} placeholder="选项内容" />
                        </Form.Item>
                        {fields.length > 2 && (
                          <Button danger size="small" onClick={() => remove(field.name)}>删除</Button>
                        )}
                      </Space>
                    </Form.Item>
                  ))}
                  <Button type="dashed" onClick={() => add('')} block icon={<PlusOutlined />}>
                    添加选项
                  </Button>
                </>
              )}
            </Form.List>
          )}
          <Form.Item
            label={currentType === 'MULTIPLE' ? '答案（多个用逗号分隔，如 A,B）' : '答案'}
            name="answer"
            rules={[{ required: true, message: '请输入答案' }]}
          >
            <Input placeholder={currentType === 'FILL' ? '填空答案，多个空用 || 分隔' : '如 A'} />
          </Form.Item>
          <Space>
            <Form.Item label="分值" name="score" rules={[{ required: true }]}>
              <Input type="number" style={{ width: 120 }} />
            </Form.Item>
            <Form.Item label="难度" name="difficulty" rules={[{ required: true }]}>
              <Select options={DIFFICULTY_OPTIONS} style={{ width: 120 }} />
            </Form.Item>
          </Space>
          <Form.Item label="知识点" name="knowledgePoint">
            <Input placeholder="如：数据结构-树" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 新建题库弹窗 */}
      <Modal
        open={bankModalOpen}
        title="新建题库"
        onCancel={() => setBankModalOpen(false)}
        onOk={handleCreateBank}
        destroyOnClose
      >
        <Form form={bankForm} layout="vertical">
          <Form.Item label="题库名称" name="name" rules={[{ required: true, message: '请输入题库名称' }]}>
            <Input placeholder="如：2024春季数据结构题库" />
          </Form.Item>
          <Form.Item label="描述" name="description">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </PageCard>
  )
}