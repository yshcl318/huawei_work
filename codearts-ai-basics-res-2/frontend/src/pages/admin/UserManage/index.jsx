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
  Popconfirm
} from 'antd'
import { PlusOutlined, UploadOutlined, ReloadOutlined } from '@ant-design/icons'
import PageCard from '../../../components/common/PageCard'
import {
  getUserList,
  createUser,
  updateUser,
  deleteUser,
  importUsers,
  resetPassword
} from '../../../api/user'
import { ROLE_LABEL } from '../../../utils'

const ROLE_OPTIONS = [
  { value: 'ADMIN', label: '管理员' },
  { value: 'TEACHER', label: '教师' },
  { value: 'STUDENT', label: '学生' }
]

const ROLE_COLOR = { ADMIN: 'magenta', TEACHER: 'blue', STUDENT: 'green' }

/**
 * 管理员 - 用户管理
 * - 表格 CRUD
 * - 角色筛选 / 姓名搜索
 * - 批量导入（Excel）
 * - 重置密码
 */
export default function UserManagePage() {
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState({ page: 1, pageSize: 10, role: undefined, realName: '' })
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [form] = Form.useForm()

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getUserList(query)
      setData(res?.list || [])
      setTotal(res?.total || 0)
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    loadData()
  }, [loadData])

  function openCreate() {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  function openEdit(record) {
    setEditing(record)
    form.setFieldsValue({
      username: record.username,
      realName: record.realName,
      role: record.role,
      userNo: record.userNo,
      classId: record.classId,
      status: record.status
    })
    setModalOpen(true)
  }

  async function handleSubmit() {
    try {
      const values = await form.validateFields()
      setSubmitting(true)
      if (editing) {
        await updateUser(editing.id, values)
        message.success('修改成功')
      } else {
        await createUser(values)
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
    await deleteUser(id)
    message.success('删除成功')
    loadData()
  }

  async function handleResetPwd(id) {
    await resetPassword(id)
    message.success('密码已重置为默认值')
  }

  async function handleImport(file) {
    try {
      const res = await importUsers(file)
      message.success(`导入完成：成功 ${res?.successCount || 0} 条，失败 ${res?.failCount || 0} 条`)
      loadData()
    } catch (e) {
      // 错误提示已统一处理
    }
    return false // 阻止 antd 自动上传
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: '用户名', dataIndex: 'username' },
    { title: '真实姓名', dataIndex: 'realName' },
    { title: '工号/学号', dataIndex: 'userNo' },
    {
      title: '角色',
      dataIndex: 'role',
      render: (role) => <Tag color={ROLE_COLOR[role]}>{ROLE_LABEL[role] || role}</Tag>
    },
    {
      title: '状态',
      dataIndex: 'status',
      render: (s) => (s === 1 ? <Tag color="success">启用</Tag> : <Tag color="default">禁用</Tag>)
    },
    {
      title: '操作',
      key: 'action',
      width: 240,
      render: (_, record) => (
        <Space>
          <Button size="small" onClick={() => openEdit(record)}>编辑</Button>
          <Button size="small" onClick={() => handleResetPwd(record.id)}>重置密码</Button>
          <Popconfirm title="确认删除该用户？" onConfirm={() => handleDelete(record.id)}>
            <Button size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <PageCard
      title="用户管理"
      extra={
        <Space>
          <Upload beforeUpload={handleImport} showUploadList={false} accept=".xlsx,.xls">
            <Button icon={<UploadOutlined />}>批量导入</Button>
          </Upload>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新增用户</Button>
          <Button icon={<ReloadOutlined />} onClick={loadData}>刷新</Button>
        </Space>
      }
    >
      <Space style={{ marginBottom: 16 }} wrap>
        <Select
          allowClear
          placeholder="按角色筛选"
          style={{ width: 140 }}
          options={ROLE_OPTIONS}
          value={query.role}
          onChange={(v) => setQuery((q) => ({ ...q, role: v, page: 1 }))}
        />
        <Input.Search
          allowClear
          placeholder="按姓名搜索"
          style={{ width: 200 }}
          onSearch={(v) => setQuery((q) => ({ ...q, realName: v, page: 1 }))}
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

      <Modal
        open={modalOpen}
        title={editing ? '编辑用户' : '新增用户'}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        confirmLoading={submitting}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            label="用户名"
            name="username"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input disabled={!!editing} />
          </Form.Item>
          {!editing && (
            <Form.Item
              label="密码"
              name="password"
              rules={[
                { required: true, message: '请输入密码' },
                { min: 6, message: '密码至少 6 位' }
              ]}
            >
              <Input.Password />
            </Form.Item>
          )}
          <Form.Item
            label="真实姓名"
            name="realName"
            rules={[{ required: true, message: '请输入真实姓名' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            label="角色"
            name="role"
            rules={[{ required: true, message: '请选择角色' }]}
          >
            <Select options={ROLE_OPTIONS} />
          </Form.Item>
          <Form.Item label="工号/学号" name="userNo">
            <Input />
          </Form.Item>
          <Form.Item label="班级ID（学生）" name="classId">
            <Input type="number" />
          </Form.Item>
          {editing && (
            <Form.Item label="状态" name="status">
              <Select options={[{ value: 1, label: '启用' }, { value: 0, label: '禁用' }]} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </PageCard>
  )
}