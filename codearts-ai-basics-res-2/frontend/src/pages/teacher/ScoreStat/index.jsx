import React, { useEffect, useState } from 'react'
import {
  Table,
  Button,
  Space,
  Select,
  Card,
  Row,
  Col,
  Statistic,
  Empty,
  Tag,
  message
} from 'antd'
import { DownloadOutlined, BarChartOutlined } from '@ant-design/icons'
import PageCard from '../../../components/common/PageCard'
import {
  getScoreList,
  getScoreDistribution,
  getClassComparison,
  getKnowledgeAnalysis,
  exportScores
} from '../../../api/score'
import { getExamList } from '../../../api/exam'

/**
 * 教师 - 成绩统计
 * - 选择考试
 * - 成绩列表
 * - 成绩分布统计（平均/最高/最低/及格率/分数段分布）
 * - 班级对比 / 知识点掌握分析
 * - 成绩导出 Excel
 */
export default function ScoreStatPage() {
  const [exams, setExams] = useState([])
  const [examId, setExamId] = useState(undefined)
  const [scores, setScores] = useState([])
  const [distribution, setDistribution] = useState(null)
  const [classComp, setClassComp] = useState([])
  const [knowledge, setKnowledge] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    getExamList({ page: 1, pageSize: 200 }).then((res) => setExams(res?.list || []))
  }, [])

  useEffect(() => {
    if (!examId) return
    setLoading(true)
    Promise.allSettled([
      getScoreList(examId),
      getScoreDistribution(examId),
      getClassComparison(examId),
      getKnowledgeAnalysis(examId)
    ]).then(([s, d, c, k]) => {
      setScores(s.status === 'fulfilled' ? s.value || [] : [])
      setDistribution(d.status === 'fulfilled' ? d.value : null)
      setClassComp(c.status === 'fulfilled' ? c.value || [] : [])
      setKnowledge(k.status === 'fulfilled' ? k.value || [] : [])
    }).finally(() => setLoading(false))
  }, [examId])

  async function handleExport() {
    try {
      await exportScores(examId, `考试${examId}_成绩.xlsx`)
      message.success('导出成功')
    } catch (e) {
      // 错误提示已统一处理
    }
  }

  const scoreColumns = [
    { title: '排名', dataIndex: 'rankInExam', width: 80 },
    { title: '学生ID', dataIndex: 'studentId', width: 90 },
    { title: '总分', dataIndex: 'totalScore', width: 90, render: (v) => <b>{v}</b> },
    { title: '客观题得分', dataIndex: 'objectiveScore', width: 110 },
    { title: '主观题得分', dataIndex: 'subjectiveScore', width: 110 },
    {
      title: '发布状态',
      dataIndex: 'isPublished',
      width: 100,
      render: (p) => (p === 1 ? <Tag color="success">已发布</Tag> : <Tag>未发布</Tag>)
    }
  ]

  return (
    <PageCard
      title="成绩统计"
      extra={
        <Space>
          <Select
            placeholder="选择考试"
            style={{ width: 240 }}
            value={examId}
            onChange={setExamId}
            options={exams.map((e) => ({ value: e.id, label: e.name }))}
          />
          {examId && (
            <Button icon={<DownloadOutlined />} onClick={handleExport}>导出成绩</Button>
          )}
        </Space>
      }
    >
      {!examId ? (
        <Empty description="请先选择一场考试" />
      ) : (
        <>
          {/* 统计概览卡片 */}
          {distribution && (
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col xs={12} sm={6}><Card bordered={false}><Statistic title="平均分" value={distribution.average} precision={1} /></Card></Col>
              <Col xs={12} sm={6}><Card bordered={false}><Statistic title="最高分" value={distribution.maxScore} precision={1} valueStyle={{ color: '#3f8600' }} /></Card></Col>
              <Col xs={12} sm={6}><Card bordered={false}><Statistic title="最低分" value={distribution.minScore} precision={1} valueStyle={{ color: '#cf1322' }} /></Card></Col>
              <Col xs={12} sm={6}><Card bordered={false}><Statistic title="及格率" value={distribution.passRate} precision={1} suffix="%" /></Card></Col>
            </Row>
          )}

          {/* 分数段分布 */}
          {distribution?.distribution?.length > 0 && (
            <Card title="分数段分布" bordered={false} style={{ marginBottom: 16 }}>
              <Space wrap>
                {distribution.distribution.map((d) => (
                  <Tag key={d.range} style={{ padding: '4px 12px', fontSize: 14 }}>
                    {d.range}：{d.count} 人
                  </Tag>
                ))}
              </Space>
            </Card>
          )}

          {/* 班级对比 */}
          {classComp.length > 0 && (
            <Card title="班级对比分析" bordered={false} style={{ marginBottom: 16 }}>
              <Table
                rowKey={(r) => r.classId || r.className}
                size="small"
                pagination={false}
                dataSource={classComp}
                columns={[
                  { title: '班级', dataIndex: 'className' },
                  { title: '人数', dataIndex: 'count' },
                  { title: '平均分', dataIndex: 'average' },
                  { title: '最高分', dataIndex: 'maxScore' },
                  { title: '最低分', dataIndex: 'minScore' },
                  { title: '及格率', dataIndex: 'passRate', render: (v) => `${v}%` }
                ]}
              />
            </Card>
          )}

          {/* 知识点掌握分析 */}
          {knowledge.length > 0 && (
            <Card title={<><BarChartOutlined /> 知识点掌握分析</>} bordered={false} style={{ marginBottom: 16 }}>
              <Table
                rowKey={(r) => r.knowledgePoint}
                size="small"
                pagination={false}
                dataSource={knowledge}
                columns={[
                  { title: '知识点', dataIndex: 'knowledgePoint' },
                  { title: '题目数', dataIndex: 'questionCount' },
                  { title: '平均得分率', dataIndex: 'correctRate', render: (v) => `${v}%` }
                ]}
              />
            </Card>
          )}

          {/* 成绩明细列表 */}
          <Table
            rowKey={(r) => r.id || r.studentId}
            loading={loading}
            columns={scoreColumns}
            dataSource={scores}
            pagination={{ pageSize: 10 }}
          />
        </>
      )}
    </PageCard>
  )
}