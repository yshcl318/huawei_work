// ============================================================
// 控制台分级日志工具
// 级别：debug < info < warn < error
// 通过 LOG_LEVEL 环境变量控制输出级别
// ============================================================

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const currentLevel = LEVELS[process.env.LOG_LEVEL || 'info'] || LEVELS.info;

function format(level, args) {
  const time = new Date().toISOString();
  return [`[${time}] [${level.toUpperCase()}]`, ...args];
}

const logger = {
  debug(...args) {
    if (currentLevel <= LEVELS.debug) {
      console.debug(...format('DEBUG', args));
    }
  },
  info(...args) {
    if (currentLevel <= LEVELS.info) {
      console.log(...format('INFO', args));
    }
  },
  warn(...args) {
    if (currentLevel <= LEVELS.warn) {
      console.warn(...format('WARN', args));
    }
  },
  error(...args) {
    if (currentLevel <= LEVELS.error) {
      console.error(...format('ERROR', args));
    }
  },
};

export default logger;