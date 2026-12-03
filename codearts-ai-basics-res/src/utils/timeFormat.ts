function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

export function formatDateTime(timestamp: number): string {
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return ''
  const date = new Date(timestamp)
  const y = date.getFullYear()
  const mo = pad(date.getMonth() + 1)
  const d = pad(date.getDate())
  const h = pad(date.getHours())
  const mi = pad(date.getMinutes())
  return `${y}-${mo}-${d} ${h}:${mi}`
}

export function formatRelativeTime(timestamp: number): string {
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return ''
  const diff = Date.now() - timestamp
  if (diff < 0) return '刚刚'
  const minute = 60 * 1000
  const hour = 60 * minute
  const day = 24 * hour

  if (diff < minute) return '刚刚'
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`
  return formatDateTime(timestamp)
}