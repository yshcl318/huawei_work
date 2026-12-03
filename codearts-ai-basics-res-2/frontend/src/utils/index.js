// 通用工具函数集合

/**
 * 本地存储封装（带 JSON 序列化）
 */
export const storage = {
  get(key) {
    const raw = localStorage.getItem(key)
    if (raw === null || raw === undefined) return null
    try {
      return JSON.parse(raw)
    } catch {
      return raw
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value))
  },
  remove(key) {
    localStorage.removeItem(key)
  }
}

/**
 * 秒数格式化为 HH:MM:SS
 */
export function formatCountdown(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(sec)}`
}

/**
 * 日期时间格式化（兼容 ISO 字符串 / Date）
 */
export function formatDateTime(value) {
  if (!value) return '-'
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * 角色中文映射
 */
export const ROLE_LABEL = {
  ADMIN: '管理员',
  TEACHER: '教师',
  STUDENT: '学生'
}

/**
 * 题型中文映射
 */
export const QUESTION_TYPE_LABEL = {
  SINGLE: '单选题',
  MULTIPLE: '多选题',
  JUDGE: '判断题',
  FILL: '填空题'
}

/**
 * 难度中文映射
 */
export const DIFFICULTY_LABEL = {
  1: '简单',
  2: '中等',
  3: '困难'
}

/**
 * 考试状态中文映射
 */
export const EXAM_STATUS_LABEL = {
  NOT_STARTED: '未开始',
  IN_PROGRESS: '进行中',
  FINISHED: '已结束'
}

/**
 * 答卷状态中文映射
 */
export const RECORD_STATUS_LABEL = {
  NOT_STARTED: '未开始',
  IN_PROGRESS: '答题中',
  SUBMITTED: '已交卷',
  MARKED: '已阅卷'
}

/**
 * 防抖
 */
export function debounce(fn, wait = 300) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), wait)
  }
}

/**
 * 下载二进制流为文件
 */
export function downloadBlob(data, filename) {
  const blob = new Blob([data])
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}