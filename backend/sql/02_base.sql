-- =====================================================================
-- 基础种子数据：菜单/字典/角色/用户/口岸/通道/卡口/场站/指标/班次等
-- 约束：菜单 url 必须与前端 src/router/**/*.route.ts 的 path 完全一致
-- =====================================================================
USE smartport_dispatch;

-- ------------------------------------------------ 口岸（与前端 public/geo/ports.json 同源）
INSERT INTO sys_port (code, name, city_adcode, lon, lat, port_type, design_capacity, channel_count, status) VALUES
('XSMG','星门港','730100',103.0273,23.1863,'公路',1200,12,1),
('XSWC','望川港','730300',103.8438,22.7700,'公路',1200,10,1),
('XSQY','青崖港','730600',104.7371,22.5345,'公路',2500,14,1),
('XSBL','白鹿港','730400',105.6368,22.3246,'公路',200,4,1),
('XSYG','雁归港','730900',106.5391,22.1270,'公路',300,6,1),
('XSXY','临渊港','730700',107.4591,22.0457,'公路',900,8,1),
('XSTQ','铁泉港','730800',108.2931,22.4305,'公路',60,2,1),
('XSSZ','沙洲港','730200',108.8569,23.0142,'公路',80,3,1);

-- ------------------------------------------------ 部门
INSERT INTO sys_dept (id, parent_id, name, code) VALUES
(1,0,'星枢省口岸调度中心','HQ'),
(2,1,'综合协调处','ZH'),
(3,1,'通关管理处','TG'),
(4,1,'装备保障处','ZB'),
(5,1,'预警监测处','YJ'),
(6,1,'信息技术处','XX'),
(7,1,'星门港办事处','MG'),
(8,1,'望川港办事处','WC'),
(9,1,'青崖港办事处','QY'),
(10,1,'临渊港办事处','LY');

-- ------------------------------------------------ 角色
INSERT INTO sys_role (id, code, name, note) VALUES
(1,'ADMIN','系统管理员','全部权限'),
(2,'DISPATCHER','调度员','业务模块，无系统管理'),
(3,'VIEWER','观察员','大屏与看板只读');

-- ------------------------------------------------ 用户（admin/admin123，其余 123456）
INSERT INTO sys_user (id, username, password_hash, true_name, sex, org_code, dept_id, phone, status) VALUES
(1,'admin','240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9','系统管理员',1,'XSMG',1,'13800000001',1),
(2,'sched01','8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92','陈调度',1,'XSMG',2,'13800000002',1),
(3,'warn01','8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92','林预警',2,'XSQY',5,'13800000003',1),
(4,'equip01','8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92','赵装备',1,'XSWC',4,'13800000004',1),
(5,'view01','8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92','周观察',2,'XSMG',1,'13800000005',1),
(6,'port01','8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92','星门港值班员',1,'XSMG',7,'13800000006',1);

INSERT INTO sys_user_role (user_id, role_id) VALUES (1,1),(2,2),(3,2),(4,2),(5,3),(6,2);
INSERT INTO sys_user_port (user_id, port_code)
SELECT 1, code FROM sys_port
UNION ALL SELECT 2, 'XSMG' UNION ALL SELECT 3, 'XSQY' UNION ALL SELECT 4, 'XSWC'
UNION ALL SELECT 5, 'XSMG' UNION ALL SELECT 6, 'XSMG';

-- ------------------------------------------------ 菜单（id 显式编号；url=前端路由 path；演示版精简为 8 组 15 项，按演示动线排序）
INSERT INTO sys_menu (id, parent_id, name, url, icon, sort, type) VALUES
(1,0,'首页','/dashboard','DashboardOutlined',1,'menu'),
(10,0,'国门大屏','/voucher/gateway','GlobalOutlined',10,'menu'),
(25,0,'在途监管','/transit/monitor','VideoCameraOutlined',25,'menu'),
(27,0,'全景巡检','/panorama/tour','EyeOutlined',27,'menu'),
(20,0,'通关分析',NULL,'FundViewOutlined',20,'menu'),
(21,20,'预警分析','/voucher/earlyWarning','AlertOutlined',1,'menu'),
(22,20,'拥堵预警调度','/voucher/dispatch','NodeIndexOutlined',2,'menu'),
(23,20,'通关环节分析','/voucher/runSchedule','FundProjectionScreenOutlined',3,'menu'),
(24,20,'全区运行情况','/voucher/analyse','HeatMapOutlined',4,'menu'),
(30,0,'数据趋势',NULL,'RiseOutlined',30,'menu'),
(31,30,'货运高峰趋势','/dispatchCenter/trend/freight','BarChartOutlined',1,'menu'),
(32,30,'商品淡旺季','/dispatchCenter/trend/products','ShoppingOutlined',2,'menu'),
(40,0,'调度指挥',NULL,'ControlOutlined',40,'menu'),
(41,40,'调度指挥会议','/dispatchManage/dispatchCommand','TeamOutlined',1,'menu'),
(42,40,'设备看板','/dispatchManage/equipmentSignage','AppstoreOutlined',2,'menu'),
(43,40,'视频监控','/IntelligentEquipmentManage/videoManage','VideoCameraOutlined',3,'menu'),
(50,0,'预警监测',NULL,'AlertOutlined',50,'menu'),
(51,50,'监测预警配置','/warningCenter/warningSetting','ToolOutlined',1,'menu'),
(60,0,'排班管理',NULL,'ScheduleOutlined',60,'menu'),
(61,60,'排班计划','/arrangeManage/schedulingManage','CalendarOutlined',1,'menu'),
(62,60,'排班审核','/arrangeManage/schedulingCheck','AuditOutlined',2,'menu'),
(70,0,'系统管理',NULL,'SettingOutlined',70,'menu'),
(71,70,'用户管理','/systemManage/userList','UserOutlined',1,'menu'),
(72,70,'角色管理','/systemManage/roleList','TeamOutlined',2,'menu'),
(73,70,'操作日志','/systemManage/operateLog','FileTextOutlined',3,'menu'),
(74,70,'字典管理','/systemManage/dictList','BookOutlined',4,'menu'),
(80,0,'低代码平台',NULL,'ApartmentOutlined',80,'menu'),
(81,80,'表单设计器','/lowcode/designer','FormOutlined',1,'menu'),
(82,80,'表单展示','/lowcode/render','EyeOutlined',2,'menu'),
(85,0,'智慧地图','/openlayers/demo','EnvironmentOutlined',85,'menu');

-- 按钮/指标权限点（原系统同款机制：type='button' + perms_code）
INSERT INTO sys_menu (parent_id, name, url, type, perms_code) VALUES
(1,'首页-口岸车辆统计','/voucher/manage','button','HIGHWAY_PORTS_CAR_STATISTICS'),
(1,'首页-车辆异常情况','/voucher/manage','button','ABNORMAL_OF_VEHICLES_AT_THE_FRIENDSHIP_PASS'),
(71,'用户管理-新增','/systemManage/userList','button','USERLIST_ADD'),
(71,'用户管理-编辑','/systemManage/userList','button','USERLIST_EDIT'),
(71,'用户管理-删除','/systemManage/userList','button','USERLIST_DELETE'),
(72,'角色管理-新增','/systemManage/roleList','button','ROLELIST_ADD'),
(72,'角色管理-编辑','/systemManage/roleList','button','ROLELIST_EDIT'),
(72,'角色管理-删除','/systemManage/roleList','button','ROLELIST_DELETE'),
(74,'字典管理-新增','/systemManage/dictList','button','DICTLIST_ADD'),
(74,'字典管理-编辑','/systemManage/dictList','button','DICTLIST_EDIT'),
(74,'字典管理-删除','/systemManage/dictList','button','DICTLIST_DELETE');

-- 角色授权：管理员全部；调度员无系统管理(70~74)；观察员只读大屏看板（无会议/配置/排班/系统）
INSERT INTO sys_role_menu (role_id, menu_id) SELECT 1, id FROM sys_menu;
INSERT INTO sys_role_menu (role_id, menu_id) SELECT 2, id FROM sys_menu;
DELETE FROM sys_role_menu WHERE role_id = 2 AND menu_id BETWEEN 70 AND 74;
INSERT INTO sys_role_menu (role_id, menu_id) VALUES
(3,1),(3,10),(3,25),(3,27),(3,20),(3,21),(3,22),(3,23),(3,24),
(3,30),(3,31),(3,32),(3,42),(3,43),(3,82),(3,85);

-- ------------------------------------------------ 字典
INSERT INTO sys_dict (code, name) VALUES
('ORGANIZATION','口岸'),('CHANNEL_NO','通道'),('IE_FLAG','出入境类型'),('TRADE_TYPE','贸易类型'),
('DISPATCH_TYPE','调度类型'),('TASK_STATUS','任务状态'),('DEVICE_TYPE','设备类型'),('DEVICE_STATUS','设备状态'),
('WARN_TYPE','预警类型'),('WARN_LEVEL','预警等级'),('WARN_DIM','预警维度'),('CAMERA_TYPE','摄像头类型'),
('BAYONET_TYPE','卡口类型'),('IN_OUT_TYPE','进出场类型'),('PORT_TYPE','口岸类型'),('SEX','性别'),
('USER_STATUS','用户状态'),('MEETING_TYPE','会议类型'),('SEASON','季度'),('GOODS_UNIT','计量单位'),
('OVER_FLAG','超时档位'),('CHECK_RESULT','审核结果'),('PUSH_CYCLE','推送周期'),('DATA_TYPE','数据类型'),
('INDICATOR_SCOPE','指标范围'),('INDICATOR_CATEGORY','指标类别');

INSERT INTO sys_dict_value (dict_code, code, name, sort) VALUES
('IE_FLAG','I','入境',1),('IE_FLAG','E','出境',2),
('TRADE_TYPE','BIG','大贸',1),('TRADE_TYPE','MUTUAL','互市',2),
('DISPATCH_TYPE','NOTICE','通知建议',1),('DISPATCH_TYPE','SMS','短信提醒',2),('DISPATCH_TYPE','VIDEO','视频调度',3),('DISPATCH_TYPE','PHONE','电话调度',4),('DISPATCH_TYPE','TASK','任务下发',5),
('TASK_STATUS','published','已发布',1),('TASK_STATUS','pending','待完成',2),('TASK_STATUS','done','已完成',3),
('DEVICE_TYPE','AGV','无人车',1),('DEVICE_TYPE','LIFT','吊装设备',2),('DEVICE_TYPE','CAR','检疫设备',3),('DEVICE_TYPE','COLLECT','汇总设备',4),('DEVICE_TYPE','CAMERA','监控设备',5),('DEVICE_TYPE','SERVER','服务器',6),('DEVICE_TYPE','NETWORK','网络设备',7),('DEVICE_TYPE','STORAGE','存储设备',8),
('DEVICE_STATUS','RUNNING','运行',1),('DEVICE_STATUS','IDLE','待机',2),('DEVICE_STATUS','FAULT','故障',3),('DEVICE_STATUS','OFF','停机',4),
('WARN_TYPE','TIMEOUT','超时预警',1),('WARN_TYPE','CONGESTION','拥堵预警',2),('WARN_TYPE','DEVICE','设备预警',3),('WARN_TYPE','PRICE','价格预警',4),('WARN_TYPE','CAPACITY','容量预警',5),
('WARN_LEVEL','RED','一级(红)',1),('WARN_LEVEL','YELLOW','二级(黄)',2),
('WARN_DIM','PORT','口岸维度',1),('WARN_DIM','CHANNEL','通道维度',2),('WARN_DIM','YARD','场站维度',3),
('CAMERA_TYPE','DOME','球机',1),('CAMERA_TYPE','BULLET','枪机',2),('CAMERA_TYPE','PANORAMIC','全景',3),
('BAYONET_TYPE','ONE','一道卡',1),('BAYONET_TYPE','TWO','二道卡',2),('BAYONET_TYPE','VERIFY','查验卡口',3),('BAYONET_TYPE','PASS','通行区',4),
('IN_OUT_TYPE','IN','进场',1),('IN_OUT_TYPE','OUT','出场',2),
('PORT_TYPE','ROAD','公路',1),('PORT_TYPE','RAIL','铁路',2),('PORT_TYPE','WATER','水港',3),('PORT_TYPE','AIR','航空',4),('PORT_TYPE','RIVER','内河',5),
('SEX','1','男',1),('SEX','2','女',2),
('USER_STATUS','1','启用',1),('USER_STATUS','0','停用',2),
('MEETING_TYPE','INSTANT_MEETING','快速会议',1),('MEETING_TYPE','RESERVATION_MEETING','预定会议',2),
('SEASON','Q1','一季度',1),('SEASON','Q2','二季度',2),('SEASON','Q3','三季度',3),('SEASON','Q4','四季度',4),
('GOODS_UNIT','TON','吨',1),('GOODS_UNIT','VEHICLE','辆',2),('GOODS_UNIT','BOX','箱',3),
('OVER_FLAG','24','超24小时',1),('OVER_FLAG','48','超48小时',2),('OVER_FLAG','72','超72小时',3),
('CHECK_RESULT','approved','通过',1),('CHECK_RESULT','rejected','不通过',2),
('PUSH_CYCLE','5','每5分钟',1),('PUSH_CYCLE','30','每30分钟',2),('PUSH_CYCLE','D','每日',3),
('DATA_TYPE','STRUCT','结构化',1),('DATA_TYPE','UNSTRUCT','非结构化',2),
('INDICATOR_SCOPE','MACRO','宏观',1),('INDICATOR_SCOPE','MICRO','微观',2),
('INDICATOR_CATEGORY','TIME','时效类',1),('INDICATOR_CATEGORY','FLOW','流量类',2),('INDICATOR_CATEGORY','DEVICE','设备类',3),('INDICATOR_CATEGORY','PRICE','价格类',4);

-- ------------------------------------------------ 通道/场站/卡口（四层主数据样例，主口岸齐全）
INSERT INTO biz_channel (id, code, port_code, name, direction, lane_count) VALUES
(1,'730100101MG','XSMG','星门港1号通道(进)','I',4),
(2,'730100202MG','XSMG','星门港2号通道(出)','E',4),
(3,'730100303MG','XSMG','星门港3号通道(进)','I',2),
(4,'730100404MG','XSMG','星门港4号通道(出)','E',2),
(5,'730200101WC','XSWC','望川港1号通道(进)','I',3),
(6,'730200202WC','XSWC','望川港2号通道(出)','E',3),
(7,'730600101QY','XSQY','青崖港1号通道(进)','I',6),
(8,'730600202QY','XSQY','青崖港2号通道(出)','E',6),
(9,'730400101BL','XSBL','白鹿港1号通道(进)','I',2),
(10,'730400202BL','XSBL','白鹿港2号通道(出)','E',2),
(11,'730700101LY','XSXY','临渊港1号通道(进)','I',4),
(12,'730700202LY','XSXY','临渊港2号通道(出)','E',4),
(13,'730900101YG','XSYG','雁归港1号通道(进)','I',2),
(14,'730900202YG','XSYG','雁归港2号通道(出)','E',2),
(15,'730800101TQ','XSTQ','铁泉港1号通道(进)','I',1),
(16,'730800202TQ','XSTQ','铁泉港2号通道(出)','E',1),
(17,'730200303SZ','XSSZ','沙洲港1号通道(进)','I',1),
(18,'730200404SZ','XSSZ','沙洲港2号通道(出)','E',1);

INSERT INTO biz_yard (id, code, name, port_code, capacity, queue_current) VALUES
(1,'YD0101','星门港货运场站','XSMG',500,86),
(2,'YD0102','星门港保税场站','XSMG',300,42),
(3,'YD0201','望川港货运场站','XSWC',400,55),
(4,'YD0601','青崖港货运场站','XSQY',800,120),
(5,'YD0401','白鹿港货运场站','XSBL',100,12),
(6,'YD0701','临渊港货运场站','XSXY',300,64),
(7,'YD0901','雁归港货运场站','XSYG',150,18),
(8,'YD0801','铁泉港货运场站','XSTQ',60,5),
(9,'YD0202','沙洲港货运场站','XSSZ',80,7);

INSERT INTO biz_bayonet (id, customs_code, name, channel_id, ie_flag, in_out_type, yard_id) VALUES
(1,'73001001001001','星门港一道卡(进)',1,'I','进场',NULL),
(2,'73001001002001','星门港二道卡(进)',1,'I','出场',1),
(3,'73001002001001','星门港一道卡(出)',2,'E','进场',NULL),
(4,'73001002002001','星门港二道卡(出)',2,'E','出场',2),
(5,'73001003001001','星门港查验卡口',3,'I','进场',1),
(6,'73001003001002','星门港通行区卡口',3,'I','出场',NULL),
(7,'73002001001001','望川港一道卡(进)',5,'I','进场',NULL),
(8,'73002001002001','望川港二道卡(进)',5,'I','出场',3),
(9,'73006001001001','青崖港一道卡(进)',7,'I','进场',NULL),
(10,'73006001002001','青崖港二道卡(进)',7,'I','出场',4),
(11,'73004001001001','白鹿港一道卡(进)',9,'I','进场',NULL),
(12,'73007001001001','临渊港一道卡(进)',11,'I','进场',NULL),
(13,'73007001002001','临渊港二道卡(进)',11,'I','出场',6),
(14,'73009001001001','雁归港一道卡(进)',13,'I','进场',NULL),
(15,'73008001001001','铁泉港一道卡(进)',15,'I','进场',NULL),
(16,'73002003001001','沙洲港一道卡(进)',17,'I','进场',NULL);

-- ------------------------------------------------ 通关时效指标（IndicatorModal 公式来源）
INSERT INTO biz_pass_metric (code, name, formula, unit, scope, category) VALUES
('CAR_FLOW_TODAY','当日通关车辆数','统计当日各口岸已放行车辆总数，按出入境与大贸/互市拆分','辆','宏观','流量'),
('CAR_FLOW_APPOINT','当日预约车辆数','统计当日各口岸通关计划预约车辆总数','辆','宏观','流量'),
('AVG_PASS_TIME','平均通关时长','申报时间至放行时间的平均间隔（命中/非命中查验分别统计）','分钟','宏观','时效'),
('AVG_GATE_TIME','一二道卡平均通行时长','一道卡抬杠时间至二道卡抬杠时间的平均间隔','分钟','微观','时效'),
('AVG_YARD_TIME','场站平均通行时长','场站进入至离开的平均间隔','小时','微观','时效'),
('OVER_24H','超24小时等待车辆数','申报出境车辆在监管场所外排队等待超24小时的车辆数（货场至卡二/卡三）','辆','宏观','时效'),
('OVER_48H','超48小时等待车辆数','排队等待超48小时的车辆数','辆','宏观','时效'),
('OVER_72H','超72小时等待车辆数','排队等待超72小时的车辆数','辆','宏观','时效'),
('CHECK_RATE','查验率','命中查验车辆数占通关车辆总数比例','％','宏观','时效'),
('HIT_RATE','查验命中率','查验发现问题车辆数占查验车辆数比例','％','宏观','时效'),
('CAPACITY_USE','通关能力利用率','当日实际通关量 ÷ 设计日通关能力','％','宏观','流量'),
('PEAK_FLOW','日高峰车流量','分时段统计车流量的最大时段值','辆/时','宏观','流量');

-- ------------------------------------------------ 预警指标（规则编辑器样例）
INSERT INTO warn_indicator (code, name, scope, category, level, formula, expr, red_threshold, yellow_threshold, unit, data_source, status) VALUES
('W-Over24','场站外排队超时','宏观','时效','RED','出境车辆排队等待>24h','COUNT(over_flag>=24) BY port',50,20,'辆','biz_vehicle_pass',1),
('W-YardFull','场站容量预警','微观','时效','YELLOW','场站排队≥容量90%','queue_current/capacity',0.9,0.75,'％','biz_yard',1),
('W-CapacityOver','通关量超设计能力','宏观','流量','RED','当日预约量>设计能力','appoint/design_capacity',1.0,0.85,'％','biz_vehicle_pass',1),
('W-DeviceFault','设备故障预警','微观','设备','YELLOW','故障设备数>阈值','COUNT(status=FAULT) BY port',5,2,'台','eq_device',1),
('W-PriceUp','商品价格上涨预警','宏观','价格','YELLOW','日涨幅>阈值','change_ratio',0.15,0.08,'％','goods_price',1);

INSERT INTO warn_combination (name, conditions_json, logic, warn_type, warn_level, accept_units, enabled) VALUES
('主口岸超时+拥堵组合','[{"field":"W-Over24","op":">=","value":20},{"field":"W-CapacityOver","op":">=","value":0.85}]','AND','CONGESTION','RED','通关管理处;星门港办事处',1),
('设备故障+时效下降组合','[{"field":"W-DeviceFault","op":">=","value":2},{"field":"AVG_PASS_TIME","op":">","value":180}]','OR','DEVICE','YELLOW','装备保障处',1);

INSERT INTO warn_rule_setting (name, port_type, port_code, channel_code, yard_capacity, push_time, metrics_json, enabled) VALUES
('星门港公路口岸监测设定','公路','XSMG','730100101MG',500,'08:00:00','["W-Over24","W-YardFull","W-CapacityOver"]',1),
('青崖港公路口岸监测设定','公路','XSQY','730600101QY',800,'08:30:00','["W-Over24","W-YardFull"]',1),
('望川港公路口岸监测设定','公路','XSWC','730200101WC',400,'09:00:00','["W-DeviceFault","W-CapacityOver"]',1);

INSERT INTO warn_monitor_task (name, target, cron_expr, enabled, last_run) VALUES
('全场站容量巡检','biz_yard','0 */5 * * * ?',1,NOW()),
('超时车辆扫描','biz_vehicle_pass','0 */10 * * * ?',1,NOW()),
('设备状态巡检','eq_device','0 */15 * * * ?',1,NOW()),
('商品价格扫描','goods_price','0 0 9 * * ?',1,NOW());

-- 预警任务样例（相对当前时间）
INSERT INTO warn_task (port_code, channel_code, title, warn_type, warn_dim, warn_level, warn_time, content, accept_unit, status) VALUES
('XSMG','730100101MG','星门港出境车道排队超24小时','TIMEOUT','YARD','RED', NOW() - INTERVAL 2 HOUR, '星门港货运场站外排队等待超24小时车辆 35 辆，请协调疏运','通关管理处;星门港办事处','未处理'),
('XSQY','730600101QY','青崖港当日预约量超设计能力','CONGESTION','PORT','RED', NOW() - INTERVAL 5 HOUR, '青崖港今日预约车辆 2450 辆次，已达设计能力 98%，建议启动错峰报关','调度指挥中心','处理中'),
('XSWC','730200101WC','望川港吊装设备故障','DEVICE','PORT','YELLOW', NOW() - INTERVAL 9 HOUR, '望川港2号龙门吊传感器异常停机，已派运维处理','装备保障处','处理中'),
('XSXY','730700101LY','临渊港榴莲价格上涨预警','PRICE','PORT','YELLOW', NOW() - INTERVAL 1 DAY, '榴莲进口价日涨幅 9.2%，接近预警阈值','综合协调处','已处理'),
('XSMG','730100303MG','星门港场站容量预警','CAPACITY','YARD','YELLOW', NOW() - INTERVAL 1 DAY, '星门港保税场站排队 258 辆，容量使用率 86%','通关管理处','已处理'),
('XSBL',NULL,'白鹿港通道设备离线','DEVICE','CHANNEL','YELLOW', NOW() - INTERVAL 3 DAY, '白鹿港1号通道摄像机离线超过 2 小时','信息技术处','已处理'),
('XSQY','730600202QY','青崖港出境通关超时','TIMEOUT','PORT','RED', NOW() - INTERVAL 4 DAY, '青崖港二道卡平均通行时长较昨日上升 42%','通关管理处','已处理'),
('XSSZ',NULL,'沙洲港航运计划变更','CONGESTION','PORT','YELLOW', NOW() - INTERVAL 6 DAY, '沙洲港明日通关计划临时变更，请相关企业关注通知','综合协调处','已处理');

-- ------------------------------------------------ 排班基础
INSERT INTO sch_org (id, parent_id, name, code, port_code) VALUES
(1,0,'省调度中心','SO-HQ',NULL),
(2,1,'星门港调度组','SO-MG','XSMG'),
(3,1,'望川港调度组','SO-WC','XSWC'),
(4,1,'青崖港调度组','SO-QY','XSQY'),
(5,1,'临渊港调度组','SO-LY','XSXY');

INSERT INTO sch_post (id, name) VALUES
(1,'值班长'),(2,'调度员'),(3,'卡口值守'),(4,'场站管理员'),
(5,'监控值班'),(6,'设备运维'),(7,'预警监测员'),(8,'综合协调');

INSERT INTO sch_shift (id, name, start_time, end_time, color) VALUES
(1,'早班','08:00:00','16:00:00','#0088f0'),
(2,'中班','16:00:00','00:00:00','#52a1f3'),
(3,'夜班','00:00:00','08:00:00','#722ed1'),
(4,'全天班','09:00:00','18:00:00','#13c2c2');

-- ------------------------------------------------ 商品
INSERT INTO goods_category (id, code, name, parent_id) VALUES
(1,'FRUIT','鲜果蔬',0),(2,'ELEC','机电产品',0),(3,'MINE','矿产品',0),
(4,'TEXTILE','纺织品',0),(5,'FOOD','食品加工',0);
INSERT INTO goods_item (id, name, category_id, unit, season_json) VALUES
(1,'榴莲',1,'吨','{"Q1":0.5,"Q2":0.8,"Q3":1.4,"Q4":1.2}'),
(2,'火龙果',1,'吨','{"Q1":1.1,"Q2":1.3,"Q3":0.9,"Q4":0.7}'),
(3,'山竹',1,'吨','{"Q1":0.4,"Q2":0.9,"Q3":1.5,"Q4":1.1}'),
(4,'龙眼',1,'吨','{"Q1":0.6,"Q2":0.7,"Q3":1.3,"Q4":1.4}'),
(5,'香蕉',1,'吨','{"Q1":1.0,"Q2":1.1,"Q3":1.0,"Q4":0.9}'),
(6,'集成电路',2,'箱','{"Q1":1.0,"Q2":1.05,"Q3":1.0,"Q4":1.1}'),
(7,'电子元件',2,'箱','{"Q1":0.9,"Q2":1.0,"Q3":1.1,"Q4":1.2}'),
(8,'机械配件',2,'吨','{"Q1":1.1,"Q2":1.0,"Q3":0.95,"Q4":1.05}'),
(9,'铁矿砂',3,'吨','{"Q1":1.0,"Q2":0.95,"Q3":1.05,"Q4":1.0}'),
(10,'锰矿',3,'吨','{"Q1":0.9,"Q2":1.0,"Q3":1.1,"Q4":0.95}'),
(11,'棉纱',4,'吨','{"Q1":1.05,"Q2":1.0,"Q3":0.95,"Q4":1.0}'),
(12,'服装',4,'箱','{"Q1":0.95,"Q2":1.05,"Q3":1.1,"Q4":1.2}'),
(13,'坚果',5,'吨','{"Q1":1.2,"Q2":0.8,"Q3":0.9,"Q4":1.3}'),
(14,'咖啡豆',5,'吨','{"Q1":0.9,"Q2":0.95,"Q3":1.2,"Q4":1.15}'),
(15,'水产品',1,'吨','{"Q1":1.1,"Q2":1.2,"Q3":0.9,"Q4":0.8}');

-- ------------------------------------------------ 业务协同
INSERT INTO biz_coding_rule (rule_name, rule_std, example) VALUES
('车辆通关统一编号','73+口岸序2+日期8+流水4','7301202611270001'),
('报关单引用规则','与海关统一编号一致','7301202600000001'),
('场站编码规则','YD+口岸序2+序号2','YD0101'),
('通道编码规则','73+口岸序2+通道序3+港简称2','730100101MG');

INSERT INTO biz_basic_object (id, obj_type, obj_name, description) VALUES
(1,'车辆','通关车辆','出入境货运车辆基础信息'),
(2,'企业','申报企业','报关/互市经营主体'),
(3,'单证','报关单','进出口货物申报单证'),
(4,'设备','智能装备','卡口/吊装/无人车等设备'),
(5,'场站','货运场站','口岸配套堆场');

INSERT INTO biz_dynamic_field (type_code, field_key, field_name, sort) VALUES
('车辆','plate_no','车牌号',1),('车辆','ie_flag','出入境类型',2),('车辆','trade_type','贸易类型',3),('车辆','declare_no','报关单号',4),
('企业','credit_code','统一社会信用代码',1),('企业','corp_name','企业名称',2),('企业','contact','联系方式',3),
('单证','doc_no','单证编号',1),('单证','goods_name','品名',2),('单证','weight','毛重',3);

-- ------------------------------------------------ 调度消息（大屏滚动初始）
INSERT INTO disp_message (dispatch_type, dispatch_content, sender_type, dispatch_time) VALUES
('NOTICE','星门港今日通关计划预约车辆 920 辆，建议错峰报关','SYSTEM',NOW()),
('SMS','向星门港货场滞留超24小时车辆企业发送催促提离短信 12 条','SYSTEM',NOW()),
('WARN','青崖港当日预约量已达设计能力 92%，触发二级预警','SYSTEM',NOW()),
('VIDEO','召开星门港晚间通关协调视频调度会','USER',NOW());

-- ------------------------------------------------ 演示电子围栏（在途监管预警区域）
INSERT INTO geo_fence (id, name, enabled, points_json) VALUES
(1, '磨憨口岸预警区', 1, '[[100.62,21.62],[101.62,21.62],[101.62,20.85],[100.62,20.85]]'),
(2, '景洪城区预警区', 1, '[[100.55,22.15],[101.15,22.15],[101.15,21.72],[100.55,21.72]]');
