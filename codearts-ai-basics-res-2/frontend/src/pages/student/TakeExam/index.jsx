import React, { useEffect, useState, useRef, useCallback } from 'react'
import {
  Card,
  Button,
  Radio,
  Checkbox,
  Input,
  Space,
  Tag,
  Progress,
  Affix,
  message,
  Modal,
  Typography
} from 'antd'
import { ClockCircleOutlined, FlagOutlined } from '@ant-design/icons'
import { useParams, useNavigate } from 'react-router-dom'
import PageCard from '../../../components/common/PageCard'
import {
  enterExam,
  saveAnswer,
  submitExam,
  reportSwitchScreen
} from '../../../api/exam'
import {
  QUESTION_TYPE_LABEL,
  formatCountdown
} from '../../../utils'

const { Text } = Typography

/**
 * 学生 - 在线答题
 * - 进入考试：获取试卷、已答记录、剩余时间
 * - 倒计时：归零自动交卷
 * - 四种题型作答：单选/多选/判断/填空
 * - 答题卡：导航 + 已答状态
 * - 实时暂存：每次作答调用 saveAnswer
 * - 防作弊：禁复制/右键、切屏检测上报、超阈值强制交卷
 * - 交卷：手动 / 自动
 */
export default function TakeExamPage() {
  const { examId } = useParams()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [questions, setQuestions] = useState([])
  const [examRecordId, setExamRecordId] = useState(null)
  const [answers, setAnswers] = useState({}) // { questionId: studentAnswer }
  const [remaining, setRemaining] = useState(0)
  const [current, setCurrent] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [switchCount, setSwitchCount] = useState(0)
  const [maxSwitch, setMaxSwitch] = useState(3)
  const timerRef = useRef(null)

  // ===== 交卷 =====
  const doSubmit = useCallback(async (auto = false) => {
    if (submitting) return
    try {
      setSubmitting(true)
      await submitExam(examRecordId)
      message.success(auto ? '考试时间到，已自动交卷' : '交卷成功')
      cleanup()
      navigate('/student/exams', { replace: true })
    } catch (e) {
      message.error('交卷失败，请重试')
    } finally {
      setSubmitting(false)
    }
  }, [examRecordId, submitting, navigate])

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    document.removeEventListener('visibilitychange', handleVisibility)
    document.removeEventListener('copy', preventDefault)
    document.removeEventListener('cut', preventDefault)
    document.removeEventListener('contextmenu', preventDefault)
  }, [])

  function preventDefault(e) {
    e.preventDefault()
    message.warning('考试期间禁止该操作')
  }

  async function handleVisibility() {
    if (document.hidden && examRecordId) {
      try {
        const res = await reportSwitchScreen(examRecordId)
        const newCount = res?.switchCount || switchCount + 1
        setSwitchCount(newCount)
        if (res?.shouldForceSubmit) {
          message.error(`切屏次数超限（${newCount}次），将强制交卷`)
          doSubmit(true)
        } else {
          message.warning(`检测到切屏，当前切屏次数：${newCount}（上限 ${maxSwitch} 次）`)
        }
      } catch (e) {
        // 上报失败忽略
      }
    }
  }

  // ===== 进入考试 =====
  useEffect(() => {
    async function init() {
      try {
        setLoading(true)
        const res = await enterExam(examId)
        setExamRecordId(res.examRecordId)
        setQuestions(res.questions || [])
        setAnswers(res.answeredMap || {})
        setRemaining(res.remainingSeconds || 0)
        setMaxSwitch(res.maxSwitchCount || 3)
        // 启动倒计时
        timerRef.current = setInterval(() => {
          setRemaining((r) => {
            if (r <= 1) {
              clearInterval(timerRef.current)
              doSubmit(true)
              return 0
            }
            return r - 1
          })
        }, 1000)
        // 注入防作弊
        document.addEventListener('visibilitychange', handleVisibility)
        document.addEventListener('copy', preventDefault)
        document.addEventListener('cut', preventDefault)
        document.addEventListener('contextmenu', preventDefault)
      } catch (e) {
        message.error('进入考试失败')
        navigate('/student/exams', { replace: true })
      } finally {
        setLoading(false)
      }
    }
    init()
    return () => cleanup()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId])

  // ===== 作答暂存 =====
  async function handleAnswer(questionId, value) {
    const answerStr = Array.isArray(value) ? value.join(',') : String(value ?? '')
    setAnswers((a) => ({ ...a, [questionId]: answerStr }))
    try {
      await saveAnswer(examRecordId, {
        examRecordId,
        questionId,
        studentAnswer: answerStr
      })
    } catch (e) {
      // 暂存失败静默，交卷时再处理
    }
  }

  function handleConfirmSubmit() {
    const unanswered = questions.filter((q) => !answers[q.id]).length
    Modal.confirm({
      title: '确认交卷',
      content: unanswered > 0
        ? `您还有 ${unanswered} 道题未作答，确认交卷吗？交卷后不可修改。`
        : '确认交卷吗？交卷后不可修改。',
      okText: '确认交卷',
      cancelText: '继续答题',
      onOk: () => doSubmit(false)
    })
  }

  if (loading) {
    return <PageCard><div style={{ textAlign: 'center', padding: 40 }}>正在加载考试内容...</div></PageCard>
  }

  const q = questions[current]
  const answeredCount = questions.filter((item) => answers[item.id]).length
  const progress = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0

  return (
    <div>
      {/* 顶部倒计时固定栏 */}
      <Affix offsetTop={0}>
        <Card bordered={false} style={{ marginBottom: 16, borderRadius: 8 }}>
          <Space style={{ width: '100%', justifyContent: 'space-between' }}>
            <Space>
              <Tag color="processing" icon={<ClockCircleOutlined />}>
                剩余时间：{formatCountdown(remaining)}
              </Tag>
              <Text type="secondary">已答 {answeredCount}/{questions.length}</Text>
              {switchCount > 0 && <Tag color="warning">切屏 {switchCount}/{maxSwitch}</Tag>}
            </Space>
            <Button type="primary" danger icon={<FlagOutlined />} onClick={handleConfirmSubmit} loading={submitting}>
              交卷
            </Button>
          </Space>
          <Progress percent={progress} style={{ marginTop: 8, marginBottom: 0 }} />
        </Card>
      </Affix>

      <Space align="start" style={{ width: '100%' }} size={16}>
        {/* 题目区 */}
        <PageCard
          title={`第 ${current + 1} 题 / 共 ${questions.length} 题`}
          style={{ flex: 1 }}
        >
          {q && (
            <div>
              <Space style={{ marginBottom: 12 }}>
                <Tag color="blue">{QUESTION_TYPE_LABEL[q.type]}</Tag>
                <Text type="secondary">分值：{q.score}</Text>
              </Space>
              <div style={{ fontSize: 16, marginBottom: 16 }}>{q.content}</div>

              {/* 单选 / 判断 */}
              {(q.type === 'SINGLE' || q.type === 'JUDGE') && (
                <Radio.Group
                  value={answers[q.id] || ''}
                  onChange={(e) => handleAnswer(q.id, e.target.value)}
                >
                  <Space direction="vertical">
                    {(q.options || []).map((opt, idx) => (
                      <Radio key={idx} value={String.fromCharCode(65 + idx)}>
                        {String.fromCharCode(65 + idx)}. {opt}
                      </Radio>
                    ))}
                  </Space>
                </Radio.Group>
              )}

              {/* 多选 */}
              {q.type === 'MULTIPLE' && (
                <Checkbox.Group
                  value={(answers[q.id] || '').split(',').filter(Boolean)}
                  onChange={(val) => handleAnswer(q.id, val)}
                >
                  <Space direction="vertical">
                    {(q.options || []).map((opt, idx) => (
                      <Checkbox key={idx} value={String.fromCharCode(65 + idx)}>
                        {String.fromCharCode(65 + idx)}. {opt}
                      </Checkbox>
                    ))}
                  </Space>
                </Checkbox.Group>
              )}

              {/* 填空 */}
              {q.type === 'FILL' && (
                <Input.TextArea
                  rows={3}
                  value={answers[q.id] || ''}
                  onChange={(e) => handleAnswer(q.id, e.target.value)}
                  placeholder="请输入答案（多个空用 || 分隔）"
                />
              )}

              {/* 上一题/下一题 */}
              <Space style={{ marginTop: 24, justifyContent: 'space-between', width: '100%' }}>
                <Button disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}>上一题</Button>
                <Space>
                  {current < questions.length - 1 ? (
                    <Button type="primary" onClick={() => setCurrent((c) => c + 1)}>下一题</Button>
                  ) : (
                    <Button type="primary" danger onClick={handleConfirmSubmit} loading={submitting}>完成并交卷</Button>
                  )}
                </Space>
              </Space>
            </div>
          )}
        </PageCard>

        {/* 答题卡 */}
        <Card title="答题卡" bordered={false} style={{ width: 260, borderRadius: 8, position: 'sticky', top: 80 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
            {questions.map((item, idx) => (
              <Button
                key={item.id}
                size="small"
                type={current === idx ? 'primary' : 'default'}
                style={
                  answers[item.id]
                    ? { background: current === idx ? undefined : '#52c41a', color: '#fff', borderColor: '#52c41a' }
                    : {}
                }
                onClick={() => setCurrent(idx)}
              >
                {idx + 1}
              </Button>
            ))}
          </div>
          <div style={{ marginTop: 16, fontSize: 12, color: '#999' }}>
            <Tag color="success">绿色</Tag>已答 &nbsp;
            <Tag>白色</Tag>未答
          </div>
        </Card>
      </Space>
    </div>
  )
}