// ============================================================
// 密码哈希工具（bcryptjs）
// 注册/重置密码时 hash，登录时 compare
// ============================================================
import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

/**
 * 密码加盐哈希
 * @param {string} plain - 明文密码
 * @returns {Promise<string>} bcrypt 哈希字符串
 */
export async function hashPassword(plain) {
  return await bcrypt.hash(plain, SALT_ROUNDS);
}

/**
 * 校验密码
 * @param {string} plain - 明文密码
 * @param {string} hash - bcrypt 哈希
 * @returns {Promise<boolean>}
 */
export async function comparePassword(plain, hash) {
  return await bcrypt.compare(plain, hash);
}

export default { hashPassword, comparePassword };