-- ============================================================
-- 在线考试系统 MySQL 数据库 DDL 建表脚本
-- 数据库：MySQL 8.0+
-- 字符集：utf8mb4 / 排序规则：utf8mb4_unicode_ci
-- 说明：含字段、主键、外键、索引、注释、初始数据
-- ============================================================

-- 创建数据库
CREATE DATABASE IF NOT EXISTS `exam_db`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `exam_db`;

-- 关闭外键检查（便于初始化顺序）
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================
-- 1. 班级表 classes
-- ============================================================
DROP TABLE IF EXISTS `classes`;
CREATE TABLE `classes` (
  `id`          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '班级ID',
  `name`        VARCHAR(50)  NOT NULL COMMENT '班级名称，如：计算机2101',
  `grade`       VARCHAR(20)  NULL     COMMENT '年级，如：2021级',
  `department`  VARCHAR(50)  NULL     COMMENT '院系，如：计算机学院',
  `created_at`  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_class_name` (`name`),
  KEY `idx_class_grade` (`grade`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='班级表';

-- ============================================================
-- 2. 用户表 users
--    角色：ADMIN(管理员) / TEACHER(教师) / STUDENT(学生)
-- ============================================================
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id`            BIGINT       NOT NULL AUTO_INCREMENT COMMENT '用户ID',
  `username`      VARCHAR(50)  NOT NULL COMMENT '登录账号（工号/学号/管理员账号）',
  `password_hash` VARCHAR(100) NOT NULL COMMENT 'bcrypt 加盐哈希密码',
  `real_name`     VARCHAR(50)  NOT NULL COMMENT '真实姓名',
  `role`          ENUM('ADMIN','TEACHER','STUDENT') NOT NULL DEFAULT 'STUDENT' COMMENT '角色',
  `user_no`       VARCHAR(30)  NULL     COMMENT '工号/学号（可与username不同）',
  `class_id`      BIGINT       NULL     COMMENT '所属班级ID（学生必填，教师/管理员为空）',
  `status`        TINYINT      NOT NULL DEFAULT 1 COMMENT '状态：1=启用 0=禁用',
  `last_login_at` DATETIME     NULL     COMMENT '最后登录时间',
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`),
  KEY `idx_user_role` (`role`),
  KEY `idx_user_class` (`class_id`),
  KEY `idx_user_status` (`status`),
  CONSTRAINT `fk_user_class` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='用户表';

-- ============================================================
-- 3. 题库表 question_banks
-- ============================================================
DROP TABLE IF EXISTS `question_banks`;
CREATE TABLE `question_banks` (
  `id`          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '题库ID',
  `name`        VARCHAR(100) NOT NULL COMMENT '题库名称',
  `description` VARCHAR(255) NULL     COMMENT '题库描述',
  `creator_id`  BIGINT       NOT NULL COMMENT '创建者ID（教师）',
  `is_deleted`  TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除：0=正常 1=已删除',
  `created_at`  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  KEY `idx_bank_creator` (`creator_id`),
  KEY `idx_bank_deleted` (`is_deleted`),
  CONSTRAINT `fk_bank_creator` FOREIGN KEY (`creator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='题库表';

-- ============================================================
-- 4. 题目表 questions
--    题型：SINGLE(单选) / MULTIPLE(多选) / JUDGE(判断) / FILL(填空)
-- ============================================================
DROP TABLE IF EXISTS `questions`;
CREATE TABLE `questions` (
  `id`             BIGINT       NOT NULL AUTO_INCREMENT COMMENT '题目ID',
  `bank_id`        BIGINT       NOT NULL COMMENT '所属题库ID',
  `type`           ENUM('SINGLE','MULTIPLE','JUDGE','FILL') NOT NULL COMMENT '题型',
  `content`        TEXT         NOT NULL COMMENT '题干内容（支持HTML）',
  `options`        JSON         NULL     COMMENT '选项JSON，如["A.选项","B.选项"]，填空题为空',
  `answer`         VARCHAR(500) NOT NULL COMMENT '标准答案：单选如"A"，多选如"A,B"，判断如"true"，填空如"答案文本"',
  `score`          DECIMAL(5,1) NOT NULL DEFAULT 2.0 COMMENT '默认分值',
  `difficulty`     TINYINT      NOT NULL DEFAULT 2 COMMENT '难度：1=简单 2=中等 3=困难',
  `knowledge_point` VARCHAR(100) NULL   COMMENT '知识点标签',
  `creator_id`     BIGINT       NOT NULL COMMENT '创建者ID（教师）',
  `is_deleted`     TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除：0=正常 1=已删除',
  `created_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_q_bank` (`bank_id`),
  KEY `idx_q_type` (`type`),
  KEY `idx_q_difficulty` (`difficulty`),
  KEY `idx_q_knowledge` (`knowledge_point`),
  KEY `idx_q_creator` (`creator_id`),
  KEY `idx_q_deleted` (`is_deleted`),
  CONSTRAINT `fk_q_bank` FOREIGN KEY (`bank_id`) REFERENCES `question_banks`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_q_creator` FOREIGN KEY (`creator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='题目表';

-- ============================================================
-- 5. 试卷表 papers
-- ============================================================
DROP TABLE IF EXISTS `papers`;
CREATE TABLE `papers` (
  `id`           BIGINT       NOT NULL AUTO_INCREMENT COMMENT '试卷ID',
  `name`         VARCHAR(100) NOT NULL COMMENT '试卷名称',
  `total_score`  DECIMAL(6,1) NOT NULL DEFAULT 0 COMMENT '试卷总分',
  `build_mode`   ENUM('MANUAL','RANDOM') NOT NULL DEFAULT 'MANUAL' COMMENT '组卷方式：手工/随机',
  `creator_id`   BIGINT       NOT NULL COMMENT '创建者ID（教师）',
  `is_published` TINYINT      NOT NULL DEFAULT 0 COMMENT '是否已发布为考试：0=否 1=是',
  `created_at`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_paper_creator` (`creator_id`),
  KEY `idx_paper_published` (`is_published`),
  CONSTRAINT `fk_paper_creator` FOREIGN KEY (`creator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='试卷表';

-- ============================================================
-- 6. 试卷题目关联表 paper_questions (M:N)
-- ============================================================
DROP TABLE IF EXISTS `paper_questions`;
CREATE TABLE `paper_questions` (
  `id`          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '关联ID',
  `paper_id`    BIGINT       NOT NULL COMMENT '试卷ID',
  `question_id` BIGINT       NOT NULL COMMENT '题目ID',
  `score`       DECIMAL(5,1) NOT NULL COMMENT '本题在试卷中的分值',
  `sort_order`  INT          NOT NULL DEFAULT 0 COMMENT '题目在试卷中的排序序号',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_paper_question` (`paper_id`, `question_id`),
  KEY `idx_pq_question` (`question_id`),
  CONSTRAINT `fk_pq_paper` FOREIGN KEY (`paper_id`) REFERENCES `papers`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pq_question` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='试卷题目关联表';

-- ============================================================
-- 7. 考试表 exams
-- ============================================================
DROP TABLE IF EXISTS `exams`;
CREATE TABLE `exams` (
  `id`                 BIGINT       NOT NULL AUTO_INCREMENT COMMENT '考试ID',
  `paper_id`           BIGINT       NOT NULL COMMENT '使用的试卷ID',
  `name`               VARCHAR(100) NOT NULL COMMENT '考试名称',
  `start_time`         DATETIME     NOT NULL COMMENT '考试开始时间',
  `end_time`           DATETIME     NOT NULL COMMENT '考试结束时间',
  `duration_minutes`   INT          NOT NULL COMMENT '考试时长（分钟）',
  `allow_switch_screen` TINYINT     NOT NULL DEFAULT 1 COMMENT '是否允许切屏：1=是 0=否',
  `max_switch_count`   INT          NOT NULL DEFAULT 3 COMMENT '最大切屏次数阈值',
  `random_order`       TINYINT      NOT NULL DEFAULT 0 COMMENT '题目是否乱序：1=是 0=否',
  `status`             ENUM('NOT_STARTED','IN_PROGRESS','FINISHED') NOT NULL DEFAULT 'NOT_STARTED' COMMENT '考试状态',
  `creator_id`         BIGINT       NOT NULL COMMENT '发布者ID（教师）',
  `created_at`         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  KEY `idx_exam_paper` (`paper_id`),
  KEY `idx_exam_status` (`status`),
  KEY `idx_exam_time` (`start_time`, `end_time`),
  KEY `idx_exam_creator` (`creator_id`),
  CONSTRAINT `fk_exam_paper` FOREIGN KEY (`paper_id`) REFERENCES `papers`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_exam_creator` FOREIGN KEY (`creator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='考试表';

-- ============================================================
-- 8. 考试-班级关联表 exam_classes (M:N)
-- ============================================================
DROP TABLE IF EXISTS `exam_classes`;
CREATE TABLE `exam_classes` (
  `id`       BIGINT NOT NULL AUTO_INCREMENT COMMENT '关联ID',
  `exam_id`  BIGINT NOT NULL COMMENT '考试ID',
  `class_id` BIGINT NOT NULL COMMENT '班级ID',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_exam_class` (`exam_id`, `class_id`),
  KEY `idx_ec_class` (`class_id`),
  CONSTRAINT `fk_ec_exam` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ec_class` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='考试-班级关联表';

-- ============================================================
-- 9. 考试记录表 exam_records (学生参加考试的答卷主记录)
-- ============================================================
DROP TABLE IF EXISTS `exam_records`;
CREATE TABLE `exam_records` (
  `id`               BIGINT     NOT NULL AUTO_INCREMENT COMMENT '考试记录ID（答卷ID）',
  `exam_id`          BIGINT     NOT NULL COMMENT '考试ID',
  `student_id`       BIGINT     NOT NULL COMMENT '学生ID',
  `start_time`       DATETIME   NULL     COMMENT '实际开始答题时间',
  `submit_time`      DATETIME   NULL     COMMENT '交卷时间',
  `status`           ENUM('NOT_STARTED','IN_PROGRESS','SUBMITTED','MARKED') NOT NULL DEFAULT 'NOT_STARTED' COMMENT '答卷状态',
  `switch_count`     INT        NOT NULL DEFAULT 0 COMMENT '切屏次数',
  `remaining_seconds` INT       NOT NULL DEFAULT 0 COMMENT '剩余秒数（断点续考用）',
  `created_at`       DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_exam_student` (`exam_id`, `student_id`),
  KEY `idx_er_student` (`student_id`),
  KEY `idx_er_status` (`status`),
  CONSTRAINT `fk_er_exam` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_er_student` FOREIGN KEY (`student_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='考试记录表（答卷主表）';

-- ============================================================
-- 10. 答题记录表 answers (逐题作答明细)
-- ============================================================
DROP TABLE IF EXISTS `answers`;
CREATE TABLE `answers` (
  `id`             BIGINT       NOT NULL AUTO_INCREMENT COMMENT '答题记录ID',
  `exam_record_id` BIGINT       NOT NULL COMMENT '考试记录ID（答卷ID）',
  `question_id`    BIGINT       NOT NULL COMMENT '题目ID',
  `student_answer` VARCHAR(500) NULL     COMMENT '学生作答内容',
  `is_correct`     TINYINT      NULL     COMMENT '是否正确：1=对 0=错 NULL=未判',
  `score`          DECIMAL(5,1) NULL     COMMENT '本题得分',
  `review_status`  ENUM('PENDING','AUTO','WAIT_REVIEW','REVIEWED') NOT NULL DEFAULT 'PENDING' COMMENT '判分状态',
  `reviewed_by`    BIGINT       NULL     COMMENT '人工复核人ID（教师）',
  `created_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_record_question` (`exam_record_id`, `question_id`),
  KEY `idx_ans_question` (`question_id`),
  KEY `idx_ans_review_status` (`review_status`),
  CONSTRAINT `fk_ans_record` FOREIGN KEY (`exam_record_id`) REFERENCES `exam_records`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ans_question` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='答题记录表（逐题明细）';

-- ============================================================
-- 11. 成绩表 scores
-- ============================================================
DROP TABLE IF EXISTS `scores`;
CREATE TABLE `scores` (
  `id`               BIGINT       NOT NULL AUTO_INCREMENT COMMENT '成绩ID',
  `exam_id`          BIGINT       NOT NULL COMMENT '考试ID',
  `student_id`       BIGINT       NOT NULL COMMENT '学生ID',
  `exam_record_id`   BIGINT       NOT NULL COMMENT '考试记录ID',
  `total_score`      DECIMAL(6,1) NOT NULL DEFAULT 0 COMMENT '总得分',
  `objective_score`  DECIMAL(6,1) NOT NULL DEFAULT 0 COMMENT '客观题得分',
  `subjective_score` DECIMAL(6,1) NOT NULL DEFAULT 0 COMMENT '主观题得分（填空人工复核）',
  `rank_in_exam`     INT          NULL     COMMENT '本场考试排名',
  `is_published`     TINYINT      NOT NULL DEFAULT 0 COMMENT '成绩是否已发布：1=是 0=否',
  `published_at`     DATETIME     NULL     COMMENT '发布时间',
  `created_at`       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_score_exam_student` (`exam_id`, `student_id`),
  KEY `idx_score_student` (`student_id`),
  KEY `idx_score_published` (`is_published`),
  CONSTRAINT `fk_score_exam` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_score_student` FOREIGN KEY (`student_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_score_record` FOREIGN KEY (`exam_record_id`) REFERENCES `exam_records`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='成绩表';

-- ============================================================
-- 12. 操作日志表 operation_logs
-- ============================================================
DROP TABLE IF EXISTS `operation_logs`;
CREATE TABLE `operation_logs` (
  `id`         BIGINT      NOT NULL AUTO_INCREMENT COMMENT '日志ID',
  `user_id`    BIGINT      NULL     COMMENT '操作人ID',
  `module`     VARCHAR(50) NOT NULL COMMENT '操作模块',
  `action`     VARCHAR(50) NOT NULL COMMENT '操作动作',
  `target_id`  BIGINT      NULL     COMMENT '操作目标对象ID',
  `detail`     TEXT        NULL     COMMENT '操作详情（JSON）',
  `ip`         VARCHAR(45) NULL     COMMENT '操作IP',
  `created_at` DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  PRIMARY KEY (`id`),
  KEY `idx_oplog_user` (`user_id`),
  KEY `idx_oplog_module` (`module`),
  KEY `idx_oplog_time` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='操作日志表';

-- ============================================================
-- 13. 登录日志表 login_logs
-- ============================================================
DROP TABLE IF EXISTS `login_logs`;
CREATE TABLE `login_logs` (
  `id`          BIGINT      NOT NULL AUTO_INCREMENT COMMENT '日志ID',
  `user_id`     BIGINT      NULL     COMMENT '用户ID（登录失败可能无对应用户）',
  `username`    VARCHAR(50) NOT NULL COMMENT '登录账号',
  `ip`          VARCHAR(45) NULL     COMMENT '登录IP',
  `is_success`  TINYINT     NOT NULL DEFAULT 1 COMMENT '是否成功：1=成功 0=失败',
  `fail_reason` VARCHAR(100) NULL    COMMENT '失败原因',
  `created_at`  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '登录时间',
  PRIMARY KEY (`id`),
  KEY `idx_loginlog_user` (`user_id`),
  KEY `idx_loginlog_time` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='登录日志表';

-- ============================================================
-- 14. 系统配置表 sys_configs
-- ============================================================
DROP TABLE IF EXISTS `sys_configs`;
CREATE TABLE `sys_configs` (
  `id`           BIGINT       NOT NULL AUTO_INCREMENT COMMENT '配置ID',
  `config_key`   VARCHAR(50)  NOT NULL COMMENT '配置键',
  `config_value` VARCHAR(255) NOT NULL COMMENT '配置值',
  `description`  VARCHAR(100) NULL     COMMENT '配置说明',
  `updated_at`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_config_key` (`config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='系统配置表';

-- ============================================================
-- 15. 备份记录表 backups
-- ============================================================
DROP TABLE IF EXISTS `backups`;
CREATE TABLE `backups` (
  `id`          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '备份ID',
  `file_name`   VARCHAR(255) NOT NULL COMMENT '备份文件名',
  `file_size`   BIGINT       NULL     COMMENT '文件大小（字节）',
  `status`      ENUM('SUCCESS','FAILED') NOT NULL DEFAULT 'SUCCESS' COMMENT '备份状态',
  `operator_id` BIGINT       NOT NULL COMMENT '操作人ID',
  `created_at`  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '备份时间',
  PRIMARY KEY (`id`),
  KEY `idx_backup_operator` (`operator_id`),
  KEY `idx_backup_time` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='备份记录表';

-- 恢复外键检查
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- 初始数据
-- ============================================================

-- 默认班级
INSERT INTO `classes` (`id`, `name`, `grade`, `department`) VALUES
  (1, '计算机2101', '2021级', '计算机学院'),
  (2, '计算机2102', '2021级', '计算机学院');

-- 默认管理员账号（密码: admin123 的 bcrypt 哈希，cost=10）
-- 注意：实际部署时应重新生成哈希，此处为示例占位哈希
INSERT INTO `users` (`id`, `username`, `password_hash`, `real_name`, `role`, `user_no`, `status`) VALUES
  (1, 'admin', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '系统管理员', 'ADMIN', 'ADMIN001', 1);

-- 默认题库
INSERT INTO `question_banks` (`id`, `name`, `description`, `creator_id`) VALUES
  (1, '通用题库', '系统默认通用题库', 1);

-- 系统默认配置
INSERT INTO `sys_configs` (`config_key`, `config_value`, `description`) VALUES
  ('default_exam_duration', '120', '默认考试时长（分钟）'),
  ('allow_switch_screen', '1', '是否允许切屏：1=是 0=否'),
  ('max_switch_count', '3', '最大切屏次数阈值'),
  ('random_order', '0', '题目是否默认乱序：1=是 0=否'),
  ('jwt_expires_in', '7200', 'JWT 有效期（秒）'),
  ('password_min_length', '6', '密码最小长度'),
  ('login_fail_lock_threshold', '5', '登录失败锁定阈值（次）'),
  ('login_lock_minutes', '30', '账号锁定时长（分钟）');

-- ============================================================
-- 建表完成
-- 表清单：classes / users / question_banks / questions / papers
--         paper_questions / exams / exam_classes / exam_records
--         answers / scores / operation_logs / login_logs
--         sys_configs / backups
-- 共 15 张表
-- ============================================================