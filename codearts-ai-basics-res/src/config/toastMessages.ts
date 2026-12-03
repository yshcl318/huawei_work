export type ToastType =
  | 'create'
  | 'update'
  | 'delete'
  | 'move'
  | 'star'
  | 'urgent'
  | 'persistError'
  | 'reset'
  | 'validationError'

export type ToastKind = 'success' | 'error' | 'warning'

export const TOAST_MESSAGES: Record<ToastType, string[]> = {
  create: [
    '✨ 新任务已加入待办，加油！',
    '📝 又一项计划就绪，行动起来！',
    '🚀 任务创建成功，冲鸭！'
  ],
  update: [
    '✏️ 任务已更新，越来越清晰了！',
    '📌 内容已保存，继续保持！',
    '🔧 修改完成，一切尽在掌握！'
  ],
  delete: [
    '🗑️ 任务已删除，轻装上阵！',
    '🍃 已清理完成，清爽多了！',
    '✔️ 删除成功，专注更重要的事吧！'
  ],
  move: [
    '🔄 状态已更新，稳步推进！',
    '📦 任务已移动，条理更清晰！',
    '🧭 换个位置，节奏刚刚好！'
  ],
  star: [
    '⭐ 已标记重要，优先处理吧！',
    '🌟 星标已切换，重点一目了然！'
  ],
  urgent: [
    '🔴 已标记紧急，抓紧搞定它！',
    '⏰ 紧急任务已更新，注意优先级！'
  ],
  persistError: [
    '⚠️ 数据保存失败，刷新后可能丢失，请检查浏览器设置。'
  ],
  reset: [
    '🧹 看板已重置，开启全新一页！',
    '🆕 重置完成，重新规划吧！'
  ],
  validationError: [
    '⚠️ 请输入任务标题后再提交。'
  ]
}

export const TOAST_KIND_BY_TYPE: Record<ToastType, ToastKind> = {
  create: 'success',
  update: 'success',
  delete: 'success',
  move: 'success',
  star: 'success',
  urgent: 'warning',
  persistError: 'error',
  reset: 'warning',
  validationError: 'error'
}

export const EXPLICIT_MESSAGES = {
  titleRequired: '任务标题不能为空',
  titleTooLong: '标题长度不能超过 50 个字符',
  descriptionTooLong: '描述长度不能超过 200 个字符',
  categoryTooLong: '分类长度不能超过 20 个字符',
  loadCorrupted: '历史数据已损坏，已重置为空看板',
  loadPartiallyInvalid: '部分无效任务已被忽略',
  loadUnavailable: '当前环境无法保存数据，刷新后数据将丢失',
  persistDegraded: '数据保存失败，刷新页面后本次修改可能丢失',
  taskNotFound: '任务已不存在'
}

export function pickToastMessage(type: ToastType): string {
  const list = TOAST_MESSAGES[type] ?? []
  if (list.length === 0) return ''
  return list[Math.floor(Math.random() * list.length)]
}