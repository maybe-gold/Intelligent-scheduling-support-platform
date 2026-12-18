-- 存量库增量补丁：站内消息表 sys_message（顶栏消息中心，已读/未读）
-- 与 01_schema.sql 保持同步维护；幂等（重复执行安全）。
-- 执行方式：node scripts/apply-sql.mjs sql/06_messages.sql

CREATE TABLE IF NOT EXISTS sys_message (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL COMMENT '目标用户 sys_user.id',
  title      VARCHAR(128) NOT NULL,
  content    VARCHAR(500),
  msg_type   VARCHAR(32) DEFAULT 'REPORT' COMMENT 'REPORT报送/TASK任务下发/NOTICE一键通知/ALERT预警/SYSTEM系统',
  is_read    TINYINT DEFAULT 0 COMMENT '0未读 1已读',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_read (user_id, is_read)
) ENGINE=InnoDB COMMENT='站内消息（顶栏消息中心，已读/未读）';
