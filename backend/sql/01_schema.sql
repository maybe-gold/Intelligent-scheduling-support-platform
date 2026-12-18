-- =====================================================================
-- 星枢口岸智能调度支撑平台（演示版）数据库结构
-- 库名：smartport_dispatch  字符集 utf8mb4
-- 幂等：可重复执行（DROP IF EXISTS）
-- =====================================================================

CREATE DATABASE IF NOT EXISTS smartport_dispatch
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE smartport_dispatch;

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- 一、系统域
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS sys_user;
CREATE TABLE sys_user (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(64)  NOT NULL UNIQUE COMMENT '登录名',
  password_hash CHAR(64)     NOT NULL COMMENT 'sha256',
  true_name     VARCHAR(64)  DEFAULT '' COMMENT '姓名',
  sex           TINYINT      DEFAULT 1 COMMENT '1男 2女',
  org_code      VARCHAR(16)  DEFAULT NULL COMMENT '所属口岸编码(sys_port.code)',
  dept_id       INT          DEFAULT NULL,
  phone         VARCHAR(20)  DEFAULT NULL,
  pic           VARCHAR(255) DEFAULT NULL COMMENT '头像URL',
  status        TINYINT      DEFAULT 1 COMMENT '1启用 0停用',
  created_at    DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='用户';

DROP TABLE IF EXISTS sys_role;
CREATE TABLE sys_role (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(64) NOT NULL,
  note VARCHAR(255) DEFAULT NULL
) ENGINE=InnoDB COMMENT='角色';

DROP TABLE IF EXISTS sys_user_role;
CREATE TABLE sys_user_role (
  user_id INT NOT NULL,
  role_id INT NOT NULL,
  PRIMARY KEY (user_id, role_id)
) ENGINE=InnoDB COMMENT='用户-角色';

DROP TABLE IF EXISTS sys_menu;
CREATE TABLE sys_menu (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  parent_id  INT          DEFAULT 0,
  name       VARCHAR(64)  NOT NULL,
  url        VARCHAR(255) DEFAULT NULL COMMENT '与前端 route path 一致',
  icon       VARCHAR(64)  DEFAULT NULL COMMENT 'antd 图标组件名',
  sort       INT          DEFAULT 0,
  type       ENUM('menu','button') NOT NULL DEFAULT 'menu',
  perms_code VARCHAR(128) DEFAULT NULL COMMENT '按钮权限码'
) ENGINE=InnoDB COMMENT='菜单/按钮权限';

DROP TABLE IF EXISTS sys_role_menu;
CREATE TABLE sys_role_menu (
  role_id INT NOT NULL,
  menu_id INT NOT NULL,
  PRIMARY KEY (role_id, menu_id)
) ENGINE=InnoDB COMMENT='角色-菜单';

DROP TABLE IF EXISTS sys_user_port;
CREATE TABLE sys_user_port (
  user_id   INT NOT NULL,
  port_code CHAR(5) NOT NULL,
  PRIMARY KEY (user_id, port_code)
) ENGINE=InnoDB COMMENT='用户授权口岸';

DROP TABLE IF EXISTS sys_dict;
CREATE TABLE sys_dict (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(64) NOT NULL
) ENGINE=InnoDB COMMENT='字典组';

DROP TABLE IF EXISTS sys_dict_value;
CREATE TABLE sys_dict_value (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  dict_code VARCHAR(64) NOT NULL,
  code      VARCHAR(64) NOT NULL,
  name      VARCHAR(128) NOT NULL,
  sort      INT DEFAULT 0,
  UNIQUE KEY uk_dict_code (dict_code, code)
) ENGINE=InnoDB COMMENT='字典值';

DROP TABLE IF EXISTS sys_dept;
CREATE TABLE sys_dept (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  parent_id INT DEFAULT 0,
  name      VARCHAR(64) NOT NULL,
  code      VARCHAR(64) DEFAULT NULL
) ENGINE=InnoDB COMMENT='部门';

DROP TABLE IF EXISTS sys_log;
CREATE TABLE sys_log (
  id        BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_name VARCHAR(64),
  module    VARCHAR(64),
  action    VARCHAR(255),
  method    VARCHAR(10),
  url       VARCHAR(500),
  ip        VARCHAR(64),
  cost_ms   INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_time (created_at)
) ENGINE=InnoDB COMMENT='操作日志';

DROP TABLE IF EXISTS sys_message;
CREATE TABLE sys_message (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL COMMENT '目标用户 sys_user.id',
  title      VARCHAR(128) NOT NULL,
  content    VARCHAR(500),
  msg_type   VARCHAR(32) DEFAULT 'REPORT' COMMENT 'REPORT报送/TASK任务下发/NOTICE一键通知/ALERT预警/SYSTEM系统',
  is_read    TINYINT DEFAULT 0 COMMENT '0未读 1已读',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_read (user_id, is_read)
) ENGINE=InnoDB COMMENT='站内消息（顶栏消息中心，已读/未读）';

DROP TABLE IF EXISTS sys_port;
CREATE TABLE sys_port (
  code            CHAR(5) PRIMARY KEY COMMENT 'XSMG',
  name            VARCHAR(32) NOT NULL,
  city_adcode     VARCHAR(6),
  lon             DECIMAL(9,4),
  lat             DECIMAL(9,4),
  port_type       VARCHAR(16) DEFAULT '公路' COMMENT '公路/铁路/水港',
  design_capacity INT DEFAULT 0 COMMENT '设计日通关能力 辆次/天',
  channel_count   INT DEFAULT 0,
  status          TINYINT DEFAULT 1
) ENGINE=InnoDB COMMENT='口岸';

-- ---------------------------------------------------------------------
-- 二、通关业务域
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS biz_channel;
CREATE TABLE biz_channel (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(12) NOT NULL UNIQUE COMMENT '9位：73+口岸序2+通道序3+港简称2',
  port_code   CHAR(5) NOT NULL,
  name        VARCHAR(64) NOT NULL,
  direction   ENUM('I','E') NOT NULL COMMENT '进/出',
  lane_count  INT DEFAULT 2,
  KEY idx_port (port_code)
) ENGINE=InnoDB COMMENT='通道';

DROP TABLE IF EXISTS biz_yard;
CREATE TABLE biz_yard (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(8) NOT NULL UNIQUE COMMENT 'YD0101',
  name          VARCHAR(64) NOT NULL,
  port_code     CHAR(5) NOT NULL,
  capacity      INT DEFAULT 200 COMMENT '容量',
  queue_current INT DEFAULT 0 COMMENT '当前排队',
  KEY idx_port (port_code)
) ENGINE=InnoDB COMMENT='场站';

DROP TABLE IF EXISTS biz_bayonet;
CREATE TABLE biz_bayonet (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  customs_code VARCHAR(16) NOT NULL UNIQUE COMMENT '12位虚构海关编码',
  name         VARCHAR(64) NOT NULL COMMENT '一道卡/二道卡/查验卡口',
  channel_id   INT NOT NULL,
  ie_flag      ENUM('I','E') NOT NULL,
  in_out_type  VARCHAR(16) DEFAULT '进场',
  yard_id      INT DEFAULT NULL,
  KEY idx_channel (channel_id)
) ENGINE=InnoDB COMMENT='卡口';

DROP TABLE IF EXISTS biz_vehicle_pass;
CREATE TABLE biz_vehicle_pass (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  plate_no        VARCHAR(16) NOT NULL,
  ie_flag         ENUM('I','E') NOT NULL COMMENT '出入境',
  trade_type      VARCHAR(8) DEFAULT '大贸' COMMENT '大贸/互市',
  declare_no      VARCHAR(32) DEFAULT NULL COMMENT '报关单编号',
  port_code       CHAR(5) NOT NULL,
  channel_code    VARCHAR(12),
  bayonet_code    VARCHAR(16),
  declare_time    DATETIME DEFAULT NULL COMMENT '申报时间',
  gate1_time      DATETIME DEFAULT NULL COMMENT '一道卡抬杠',
  gate2_time      DATETIME DEFAULT NULL COMMENT '二道卡抬杠',
  yard_enter_time DATETIME DEFAULT NULL,
  yard_leave_time DATETIME DEFAULT NULL,
  check_time      DATETIME DEFAULT NULL COMMENT '查验时间',
  release_time    DATETIME DEFAULT NULL COMMENT '放行时间',
  pass_minutes    INT DEFAULT 0 COMMENT '总通关分钟',
  status          TINYINT DEFAULT 1 COMMENT '1已放行 0在途',
  over_flag       TINYINT DEFAULT 0 COMMENT '0正常 24/48/72 超时档',
  KEY idx_port_time (port_code, release_time),
  KEY idx_over (over_flag),
  KEY idx_release (release_time)
) ENGINE=InnoDB COMMENT='车辆通关记录（核心大表）';

DROP TABLE IF EXISTS biz_yard_queue;
CREATE TABLE biz_yard_queue (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  yard_id       INT NOT NULL,
  plate_no      VARCHAR(16) NOT NULL,
  enqueue_time  DATETIME DEFAULT NULL,
  dequeue_time  DATETIME DEFAULT NULL,
  queue_minutes INT DEFAULT 0,
  KEY idx_yard (yard_id)
) ENGINE=InnoDB COMMENT='堆场排队明细';

DROP TABLE IF EXISTS biz_pass_metric;
CREATE TABLE biz_pass_metric (
  code     VARCHAR(64) PRIMARY KEY,
  name     VARCHAR(128) NOT NULL COMMENT '指标名',
  formula  VARCHAR(500) DEFAULT NULL COMMENT '指标公式（IndicatorModal 展示）',
  unit     VARCHAR(16) DEFAULT '',
  scope    VARCHAR(32) DEFAULT NULL,
  category VARCHAR(32) DEFAULT NULL
) ENGINE=InnoDB COMMENT='通关时效指标定义';

DROP TABLE IF EXISTS biz_basic_object;
CREATE TABLE biz_basic_object (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  obj_type    VARCHAR(32) DEFAULT NULL,
  obj_name    VARCHAR(64) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='基础对象信息';

DROP TABLE IF EXISTS biz_data_collect;
CREATE TABLE biz_data_collect (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  object_id   INT DEFAULT NULL,
  data_type   VARCHAR(32) DEFAULT NULL,
  data_name   VARCHAR(64) NOT NULL,
  status      TINYINT DEFAULT 1,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='业务数据采集';

DROP TABLE IF EXISTS biz_dynamic_field;
CREATE TABLE biz_dynamic_field (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  type_code VARCHAR(64) NOT NULL COMMENT '对象类型',
  field_key VARCHAR(64) NOT NULL,
  field_name VARCHAR(64) NOT NULL,
  sort      INT DEFAULT 0
) ENGINE=InnoDB COMMENT='动态字段';

DROP TABLE IF EXISTS biz_coding_rule;
CREATE TABLE biz_coding_rule (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  rule_name  VARCHAR(64) NOT NULL,
  rule_std   VARCHAR(255) DEFAULT NULL COMMENT '编码标准',
  example    VARCHAR(64) DEFAULT NULL
) ENGINE=InnoDB COMMENT='统一编码规则';

DROP TABLE IF EXISTS biz_release_record;
CREATE TABLE biz_release_record (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  record_no    VARCHAR(32) DEFAULT NULL,
  customs_code VARCHAR(16) DEFAULT NULL COMMENT '关区代码',
  channel_name VARCHAR(64) DEFAULT NULL,
  bayonet_no   VARCHAR(16) DEFAULT NULL,
  port_code    CHAR(5),
  release_time DATETIME DEFAULT NULL,
  batch_no     VARCHAR(32) DEFAULT NULL COMMENT '货物运输批次号',
  tip          VARCHAR(255) DEFAULT NULL COMMENT '验放提示',
  plate_no     VARCHAR(16) DEFAULT NULL,
  released     TINYINT DEFAULT 1 COMMENT '是否放行',
  crossed      TINYINT DEFAULT 1 COMMENT '是否出入境',
  KEY idx_time (release_time)
) ENGINE=InnoDB COMMENT='放行记录';

-- ---------------------------------------------------------------------
-- 三、排班域
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS sch_org;
CREATE TABLE sch_org (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  parent_id INT DEFAULT 0,
  name      VARCHAR(64) NOT NULL,
  code      VARCHAR(32),
  port_code CHAR(5) DEFAULT NULL
) ENGINE=InnoDB COMMENT='排班机构';

DROP TABLE IF EXISTS sch_person;
CREATE TABLE sch_person (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  name      VARCHAR(32) NOT NULL,
  org_id    INT DEFAULT NULL,
  post_id   INT DEFAULT NULL,
  sex       TINYINT DEFAULT 1,
  phone     VARCHAR(20),
  port_code CHAR(5) DEFAULT NULL
) ENGINE=InnoDB COMMENT='排班人员';

DROP TABLE IF EXISTS sch_shift;
CREATE TABLE sch_shift (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(32) NOT NULL,
  start_time TIME NOT NULL,
  end_time   TIME NOT NULL,
  color      VARCHAR(16) DEFAULT '#0088f0'
) ENGINE=InnoDB COMMENT='班次';

DROP TABLE IF EXISTS sch_post;
CREATE TABLE sch_post (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(64) NOT NULL
) ENGINE=InnoDB COMMENT='岗位';

DROP TABLE IF EXISTS sch_schedule;
CREATE TABLE sch_schedule (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  sch_date   DATE NOT NULL,
  person_id  INT NOT NULL,
  org_id     INT DEFAULT NULL,
  shift_id   INT DEFAULT NULL,
  post_id    INT DEFAULT NULL,
  port_code  CHAR(5) DEFAULT NULL,
  status     ENUM('draft','pending','approved','rejected') DEFAULT 'draft',
  audit_remark VARCHAR(255) DEFAULT NULL,
  KEY idx_date (sch_date),
  KEY idx_status (status)
) ENGINE=InnoDB COMMENT='排班计划';

DROP TABLE IF EXISTS sch_audit;
CREATE TABLE sch_audit (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  schedule_id INT NOT NULL,
  auditor     VARCHAR(64),
  result      ENUM('approved','rejected'),
  remark      VARCHAR(255),
  audit_time  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='排班审核';

-- ---------------------------------------------------------------------
-- 四、装备域
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS eq_device;
CREATE TABLE eq_device (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  device_type   ENUM('AGV','LIFT','CAR','COLLECT','SERVER','NETWORK','STORAGE') NOT NULL COMMENT '无人车/吊装/检疫/汇总/服务器/网络/存储',
  code          VARCHAR(32) NOT NULL UNIQUE,
  name          VARCHAR(64) NOT NULL,
  model         VARCHAR(64) DEFAULT NULL,
  port_code     CHAR(5) DEFAULT NULL,
  org           VARCHAR(64) DEFAULT NULL,
  dept          VARCHAR(64) DEFAULT NULL,
  install_site  VARCHAR(128) DEFAULT NULL,
  owner         VARCHAR(32) DEFAULT NULL COMMENT '运维负责人',
  owner_phone   VARCHAR(20) DEFAULT NULL,
  status        ENUM('RUNNING','IDLE','FAULT','OFF') DEFAULT 'RUNNING',
  battery       INT DEFAULT 100 COMMENT '电量%',
  idle_minutes  INT DEFAULT 0 COMMENT '空闲待机时长',
  running_hours DECIMAL(8,1) DEFAULT 0 COMMENT '累计运行时长',
  task_count    INT DEFAULT 0,
  sort_no       INT DEFAULT 0,
  KEY idx_type (device_type),
  KEY idx_port (port_code)
) ENGINE=InnoDB COMMENT='智能装备台账';

DROP TABLE IF EXISTS eq_camera;
CREATE TABLE eq_camera (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(32) NOT NULL UNIQUE,
  name         VARCHAR(64) NOT NULL,
  port_code    CHAR(5) DEFAULT NULL,
  channel_code VARCHAR(12) DEFAULT NULL,
  location     VARCHAR(128) DEFAULT NULL COMMENT '安装位置',
  stream_url   VARCHAR(255) DEFAULT NULL COMMENT '播放地址（演示用）',
  pull_status  TINYINT DEFAULT 1 COMMENT '拉流状态',
  camera_type  VARCHAR(32) DEFAULT '枪机',
  model        VARCHAR(64) DEFAULT NULL,
  serial_no    VARCHAR(64) DEFAULT NULL,
  yard_id      INT DEFAULT NULL,
  status       ENUM('RUNNING','IDLE','FAULT','OFF') DEFAULT 'RUNNING',
  KEY idx_port (port_code)
) ENGINE=InnoDB COMMENT='摄像头台账';

DROP TABLE IF EXISTS eq_device_warn;
CREATE TABLE eq_device_warn (
  id        BIGINT AUTO_INCREMENT PRIMARY KEY,
  device_id INT,
  device_code VARCHAR(32),
  warn_type VARCHAR(64),
  level     ENUM('RED','YELLOW') DEFAULT 'YELLOW',
  content   VARCHAR(255),
  warn_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_time (warn_time)
) ENGINE=InnoDB COMMENT='设备预警记录';

-- ---------------------------------------------------------------------
-- 五、调度域
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS disp_task;
CREATE TABLE disp_task (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(128) NOT NULL,
  task_type    VARCHAR(32) DEFAULT '调度任务',
  content      TEXT,
  port_code    CHAR(5) DEFAULT NULL,
  publisher    VARCHAR(64),
  publish_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  expect_time  DATETIME DEFAULT NULL,
  dept         VARCHAR(64) DEFAULT NULL COMMENT '责任部门',
  receivers    TEXT COMMENT '接收对象JSON',
  status       ENUM('published','done','pending') DEFAULT 'published',
  KEY idx_status (status)
) ENGINE=InnoDB COMMENT='调度任务';

DROP TABLE IF EXISTS disp_task_step;
CREATE TABLE disp_task_step (
  id        BIGINT AUTO_INCREMENT PRIMARY KEY,
  task_id   BIGINT NOT NULL,
  step_name VARCHAR(64),
  handler   VARCHAR(64),
  handle_time DATETIME DEFAULT NULL,
  result    VARCHAR(255) DEFAULT NULL,
  note      VARCHAR(255) DEFAULT NULL,
  KEY idx_task (task_id)
) ENGINE=InnoDB COMMENT='任务流程步骤';

DROP TABLE IF EXISTS disp_decision;
CREATE TABLE disp_decision (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  title      VARCHAR(128),
  mode       VARCHAR(32) COMMENT '协同模式',
  content    TEXT,
  ports      VARCHAR(255),
  created_by VARCHAR(64),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='调度决策';

DROP TABLE IF EXISTS disp_file;
CREATE TABLE disp_file (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(255) NOT NULL,
  type       VARCHAR(32),
  url        VARCHAR(255),
  size       BIGINT DEFAULT 0,
  uploader   VARCHAR(64),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='调度文件库';

DROP TABLE IF EXISTS disp_meeting;
CREATE TABLE disp_meeting (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  room        VARCHAR(64),
  topic       VARCHAR(128),
  start_time  DATETIME,
  duration    INT DEFAULT 30,
  attendees   TEXT,
  meeting_type ENUM('INSTANT_MEETING','RESERVATION_MEETING') DEFAULT 'INSTANT_MEETING',
  minutes     TEXT
) ENGINE=InnoDB COMMENT='调度会议';

DROP TABLE IF EXISTS disp_message;
CREATE TABLE disp_message (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  dispatch_type   VARCHAR(32) COMMENT '通知建议/短信提醒/视频调度/预警通知',
  dispatch_time   DATETIME DEFAULT CURRENT_TIMESTAMP,
  dispatch_content VARCHAR(500),
  sender_type     ENUM('SYSTEM','USER') DEFAULT 'SYSTEM',
  KEY idx_time (dispatch_time)
) ENGINE=InnoDB COMMENT='调度消息（大屏滚动）';

-- ---------------------------------------------------------------------
-- 六、预警域
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS warn_indicator;
CREATE TABLE warn_indicator (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  code             VARCHAR(64) NOT NULL UNIQUE,
  name             VARCHAR(128) NOT NULL,
  scope            VARCHAR(32) COMMENT '宏观/微观',
  category         VARCHAR(32) COMMENT '时效/流量/设备/价格',
  level            ENUM('RED','YELLOW') DEFAULT 'YELLOW',
  formula          VARCHAR(500) COMMENT '公式',
  expr             VARCHAR(500) COMMENT '表达式',
  where_json       TEXT,
  template         TEXT COMMENT '文案模板',
  red_threshold    DECIMAL(12,2),
  yellow_threshold DECIMAL(12,2),
  unit             VARCHAR(16),
  data_source      VARCHAR(128),
  status           TINYINT DEFAULT 1
) ENGINE=InnoDB COMMENT='预警指标（规则编辑器）';

DROP TABLE IF EXISTS warn_rule_setting;
CREATE TABLE warn_rule_setting (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(128) NOT NULL,
  port_type     VARCHAR(16) DEFAULT '公路',
  port_code     CHAR(5) DEFAULT NULL,
  channel_code  VARCHAR(12) DEFAULT NULL,
  yard_capacity INT DEFAULT 200,
  push_time     TIME DEFAULT '08:00:00',
  metrics_json  TEXT COMMENT '选中指标JSON',
  enabled       TINYINT DEFAULT 1
) ENGINE=InnoDB COMMENT='监测预警设定';

DROP TABLE IF EXISTS warn_combination;
CREATE TABLE warn_combination (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(128) NOT NULL,
  conditions_json TEXT COMMENT '条件构建器JSON',
  logic           ENUM('AND','OR') DEFAULT 'AND',
  warn_type       VARCHAR(32),
  warn_level      ENUM('RED','YELLOW') DEFAULT 'YELLOW',
  accept_units    VARCHAR(255),
  enabled         TINYINT DEFAULT 1
) ENGINE=InnoDB COMMENT='预警组合配置';

DROP TABLE IF EXISTS warn_task;
CREATE TABLE warn_task (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  port_code  CHAR(5),
  channel_code VARCHAR(12),
  title      VARCHAR(128),
  warn_type  VARCHAR(32),
  warn_dim   VARCHAR(32),
  warn_level ENUM('RED','YELLOW') DEFAULT 'YELLOW',
  warn_time  DATETIME DEFAULT CURRENT_TIMESTAMP,
  content    VARCHAR(500),
  accept_unit VARCHAR(255),
  status     VARCHAR(16) DEFAULT '未处理',
  file_url   VARCHAR(255),
  KEY idx_time (warn_time)
) ENGINE=InnoDB COMMENT='预警任务';

DROP TABLE IF EXISTS warn_monitor_task;
CREATE TABLE warn_monitor_task (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  name      VARCHAR(128) NOT NULL,
  target    VARCHAR(255),
  cron_expr VARCHAR(64) DEFAULT '0 */5 * * * ?',
  enabled   TINYINT DEFAULT 1,
  last_run  DATETIME DEFAULT NULL
) ENGINE=InnoDB COMMENT='监测任务';

DROP TABLE IF EXISTS warn_record;
CREATE TABLE warn_record (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  warn_time      DATETIME NOT NULL,
  port_code      CHAR(5),
  indicator_code VARCHAR(64),
  level          ENUM('RED','YELLOW') DEFAULT 'YELLOW',
  cur_value      DECIMAL(12,2),
  content        VARCHAR(500),
  status         VARCHAR(16) DEFAULT '未处理',
  KEY idx_time (warn_time),
  KEY idx_port (port_code)
) ENGINE=InnoDB COMMENT='预警记录';

DROP TABLE IF EXISTS warn_price_record;
CREATE TABLE warn_price_record (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  date       DATE NOT NULL,
  goods_id   INT NOT NULL,
  direction  ENUM('I','E') DEFAULT 'I',
  price      DECIMAL(12,2),
  change_ratio DECIMAL(8,4) COMMENT '涨跌幅',
  level      ENUM('RED','YELLOW') DEFAULT 'YELLOW',
  KEY idx_date (date)
) ENGINE=InnoDB COMMENT='价格波动预警';

-- ---------------------------------------------------------------------
-- 七、商品/货运域
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS goods_category;
CREATE TABLE goods_category (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(64) NOT NULL,
  parent_id INT DEFAULT 0
) ENGINE=InnoDB COMMENT='商品分类';

DROP TABLE IF EXISTS goods_item;
CREATE TABLE goods_item (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(64) NOT NULL,
  category_id INT,
  unit        VARCHAR(16) DEFAULT '吨',
  season_json JSON DEFAULT NULL COMMENT '四季度权重'
) ENGINE=InnoDB COMMENT='商品';

DROP TABLE IF EXISTS goods_price;
CREATE TABLE goods_price (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  goods_id     INT NOT NULL,
  date         DATE NOT NULL,
  import_price DECIMAL(12,2),
  export_price DECIMAL(12,2),
  KEY idx_goods_date (goods_id, date)
) ENGINE=InnoDB COMMENT='商品价格';

DROP TABLE IF EXISTS freight_record;
CREATE TABLE freight_record (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  date            DATE NOT NULL,
  port_code       CHAR(5) NOT NULL,
  direction       ENUM('I','E') NOT NULL,
  cargo_volume    DECIMAL(14,2) COMMENT '货运量吨',
  loaded_vehicles INT COMMENT '重载车辆',
  vehicles        INT COMMENT '车辆数',
  passage_minutes DECIMAL(8,1) COMMENT '平均通行分钟',
  check_rate      DECIMAL(5,2) COMMENT '查验率%',
  hit_rate        DECIMAL(5,2) COMMENT '查验命中率%',
  KEY idx_port_date (port_code, date)
) ENGINE=InnoDB COMMENT='货运统计';

-- ================== 低代码表单 ==================
DROP TABLE IF EXISTS lowcode_form_data;
CREATE TABLE lowcode_form_data (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  form_id       INT NOT NULL COMMENT '所属表单',
  data_json     MEDIUMTEXT COMMENT '提交数据JSON',
  create_time   DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='低代码表单提交数据';

DROP TABLE IF EXISTS pano_marker;
CREATE TABLE pano_marker (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  scene_key     VARCHAR(64) NOT NULL COMMENT '场景标识',
  yaw           DECIMAL(8,2) NOT NULL COMMENT '水平角',
  pitch         DECIMAL(8,2) NOT NULL COMMENT '俯仰角',
  label         VARCHAR(128) DEFAULT '标记' COMMENT '标记名称',
  create_time   DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='全景手动标点';

DROP TABLE IF EXISTS lowcode_form;
CREATE TABLE lowcode_form (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(128) NOT NULL,
  schema_json   MEDIUMTEXT COMMENT '表单结构JSON',
  create_time   DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='低代码表单';

DROP TABLE IF EXISTS geo_fence;
CREATE TABLE geo_fence (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(128) NOT NULL COMMENT '围栏名称',
  enabled       TINYINT NOT NULL DEFAULT 1 COMMENT '启用 1 / 停用 0（在途监管只渲染启用的）',
  points_json   MEDIUMTEXT NOT NULL COMMENT '多边形顶点JSON：[[lng,lat],...]（WGS84，不闭合）',
  create_time   DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='电子围栏（智慧地图绘制，在途监管预警区域）';

SET FOREIGN_KEY_CHECKS = 1;
