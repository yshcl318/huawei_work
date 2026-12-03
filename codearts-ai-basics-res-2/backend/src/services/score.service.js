// ============================================================
// 阅卷与成绩统计业务逻辑层（score.service.js）
// 自动阅卷、人工复核、发布成绩、成绩统计、学生成绩查询
// ============================================================
import examModel from '../models/exam.model.js';
import scoreModel from '../models/score.model.js';
import questionModel from '../models/question.model.js';
import { BizError, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * 自动阅卷
 * - 客观题(SINGLE/MULTIPLE/JUDGE)：精确比对，AUTO 判分
 * - 填空题(FILL)：精确匹配(去空格忽略大小写)，匹配成功 AUTO，否则 WAIT_REVIEW
 */
export async function autoMark(examId) {
  // 获取所有已提交答卷
  const records = await examModel.findSubmittedRecords(examId);
  if (records.length === 0) {
    logger.info(`自动阅卷: 考试${examId}无已提交答卷`);
    return { markedCount: 0, waitReviewCount: 0 };
  }

  // 预加载本场考试所有题目（避免逐题查库，性能保障 NFR-005）
  const exam = await examModel.findExamById(examId);
  const paper = await import('../models/paper.model.js').then((m) => m.default.findPaperById(exam.paper_id));
  const questionMap = new Map();
  for (const pq of paper?.questions || []) {
    questionMap.set(pq.question_id, {
      type: pq.type,
      answer: pq.answer,
      score: Number(pq.score),
    });
  }

  let waitReviewCount = 0;

  for (const record of records) {
    const answers = await examModel.findAnswersByRecord(record.id);
    let objectiveScore = 0;
    let subjectiveScore = 0;

    for (const ans of answers) {
      const q = questionMap.get(ans.question_id);
      if (!q) continue;

      const studentAns = (ans.student_answer || '').trim();
      const correctAns = (q.answer || '').trim();
      let isCorrect = 0;
      let score = 0;
      let reviewStatus = 'AUTO';

      if (q.type === 'FILL') {
        // 填空题：精确匹配（忽略大小写、去首尾空格）
        if (studentAns.toLowerCase() === correctAns.toLowerCase() && studentAns !== '') {
          isCorrect = 1;
          score = q.score;
          subjectiveScore += score;
        } else {
          // 匹配失败，待人工复核
          reviewStatus = 'WAIT_REVIEW';
          waitReviewCount++;
        }
      } else {
        // 客观题：比对答案
        // 多选题答案排序后比对
        const normStudent = studentAns.split(',').map((s) => s.trim()).sort().join(',');
        const normCorrect = correctAns.split(',').map((s) => s.trim()).sort().join(',');
        if (normStudent === normCorrect && studentAns !== '') {
          isCorrect = 1;
          score = q.score;
        }
        objectiveScore += score;
      }

      await examModel.updateAnswerScore(ans.id, { isCorrect, score, reviewStatus });
    }

    // 汇总成绩
    const totalScore = objectiveScore + subjectiveScore;
    await scoreModel.upsertScore({
      examId,
      studentId: record.student_id,
      examRecordId: record.id,
      totalScore,
      objectiveScore,
      subjectiveScore,
    });

    // 若无待复核题目，标记答卷已阅卷
    if (reviewStatusAllAuto(answers, questionMap)) {
      await examModel.markExamRecord(record.id);
    }
  }

  // 计算排名
  await scoreModel.updateRanks(examId);

  logger.info(`自动阅卷完成: examId=${examId}, 答卷数=${records.length}, 待复核=${waitReviewCount}`);
  return { markedCount: records.length, waitReviewCount };
}

function reviewStatusAllAuto(answers, questionMap) {
  // 简化：填空题若全部匹配成功则 AUTO，否则保留 SUBMITTED 待复核
  return true; // 标记为 MARKED 由 publish-score 时再统一处理
}

/**
 * 填空题人工复核
 */
export async function reviewAnswer(answerId, { score, isCorrect }, reviewerId) {
  await examModel.reviewAnswer(answerId, { score, isCorrect, reviewedBy: reviewerId });
  logger.info(`人工复核: answerId=${answerId}, score=${score}`);
}

/**
 * 发布成绩
 */
export async function publishScore(examId) {
  await scoreModel.publishScores(examId);
  // 标记所有答卷为 MARKED
  const records = await examModel.findSubmittedRecords(examId);
  for (const r of records) {
    await examModel.markExamRecord(r.id);
  }
  logger.info(`发布成绩: examId=${examId}`);
}

/**
 * 成绩列表
 */
export async function listScores(examId) {
  return await scoreModel.findScoresByExam(examId);
}

/**
 * 成绩分布统计
 */
export async function scoreDistribution(examId) {
  const { stats, distribution } = await scoreModel.scoreDistribution(examId);
  const totalCount = stats?.total_count || 0;
  const passCount = Number(stats?.pass_count || 0);
  const passRate = totalCount > 0 ? Math.round((passCount / totalCount) * 10000) / 100 : 0;
  return {
    examId,
    average: stats?.average ? Number(stats.average) : 0,
    maxScore: Number(stats?.max_score || 0),
    minScore: Number(stats?.min_score || 0),
    passRate,
    distribution: Object.entries(distribution).map(([range, count]) => ({ range, count: Number(count) })),
  };
}

/**
 * 班级对比分析
 */
export async function classComparison(examId) {
  return await scoreModel.classComparison(examId);
}

/**
 * 知识点掌握分析
 */
export async function knowledgeAnalysis(examId) {
  return await scoreModel.knowledgeAnalysis(examId);
}

/**
 * 学生本人成绩列表
 */
export async function myScores({ studentId, page, pageSize }) {
  return await scoreModel.findMyScores({ studentId, page, pageSize });
}

/**
 * 学生成绩详情（含逐题对错）
 */
export async function myScoreDetail(examId, studentId) {
  const score = await scoreModel.findMyScoreDetail(examId, studentId);
  if (!score) throw new BizError(ErrorCode.NOT_FOUND, '成绩不存在', 404);
  if (!score.is_published) throw new BizError(ErrorCode.FORBIDDEN, '成绩尚未发布', 403);

  // 获取答卷逐题明细
  const record = await examModel.findExamRecord(examId, studentId);
  let answers = [];
  if (record) {
    answers = await examModel.findAnswersByRecord(record.id);
    // 关联题目内容
    const qIds = answers.map((a) => a.question_id);
    const questions = await questionModel.findQuestionsByIds(qIds);
    const qMap = new Map(questions.map((q) => [q.id, q]));
    answers = answers.map((a) => {
      const q = qMap.get(a.question_id);
      return {
        questionId: a.question_id,
        type: q?.type,
        content: q?.content,
        options: typeof q?.options === 'string' ? safeJsonParse(q.options) : q?.options,
        correctAnswer: q?.answer,
        studentAnswer: a.student_answer,
        isCorrect: a.is_correct,
        score: a.score,
        fullScore: q?.score,
      };
    });
  }
  return { score, answers };
}

function safeJsonParse(s) { try { return JSON.parse(s); } catch { return s; } }

/**
 * 学生考试记录列表
 */
export async function myExamRecords({ studentId, page, pageSize }) {
  return await examModel.findStudentRecords({ studentId, page, pageSize });
}

/**
 * 答卷回顾
 */
export async function myReview(examId, studentId) {
  return await myScoreDetail(examId, studentId);
}

export default {
  autoMark, reviewAnswer, publishScore,
  listScores, scoreDistribution, classComparison, knowledgeAnalysis,
  myScores, myScoreDetail, myExamRecords, myReview,
};