export type LogResult = 'success' | 'failure'

export interface OperationLog {
  action: string
  taskId?: string
  result: LogResult
  time: number
}

export interface LogEntry {
  action: string
  taskId?: string
  result: LogResult
}

const MAX_LOGS = 200
const buffer: OperationLog[] = []

export function log(entry: LogEntry): OperationLog {
  const record: OperationLog = {
    action: String(entry.action),
    taskId: entry.taskId ? String(entry.taskId) : undefined,
    result: entry.result,
    time: Date.now()
  }
  buffer.push(record)
  if (buffer.length > MAX_LOGS) {
    buffer.shift()
  }
  if (typeof console !== 'undefined' && typeof console.debug === 'function') {
    console.debug('[kanban]', record.action, record.result, record.taskId ?? '')
  }
  return record
}

export function getLogs(): OperationLog[] {
  return buffer.map((item) => ({ ...item }))
}

export function clearLogs(): void {
  buffer.length = 0
}