-- 访问痕迹审计（隐蔽入口：/ops/visitTrace，仅 ADMIN 角色可查）
-- 幂等：可重复执行（部署流水线自动应用）
CREATE TABLE IF NOT EXISTS sys_visit (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  ip VARCHAR(64) NOT NULL COMMENT '访问 IP',
  region VARCHAR(128) DEFAULT '未知' COMMENT 'IP 归属地（国家/省/市）',
  user_name VARCHAR(64) DEFAULT 'anonymous' COMMENT '操作人（登录名）',
  path VARCHAR(255) COMMENT '入口路由',
  user_agent VARCHAR(255) COMMENT '浏览器 UA',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '访问时间',
  KEY idx_time (created_at),
  KEY idx_ip (ip)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='访问痕迹（隐蔽审计）';
