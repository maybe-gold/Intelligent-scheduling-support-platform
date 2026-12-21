-- 数字孪生场景配置（副通道 3D 场景：天地图卫星地面 + GLB 模型按经纬度落位）
-- 幂等：可重复执行（部署流水线自动应用），不会覆盖编辑器已保存的场景
CREATE TABLE IF NOT EXISTS twin_scene (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(64) NOT NULL DEFAULT '未命名场景',
  center_lng DOUBLE NOT NULL COMMENT '场景中心经度',
  center_lat DOUBLE NOT NULL COMMENT '场景中心纬度',
  span_deg DOUBLE NOT NULL DEFAULT 0.006 COMMENT '场景覆盖范围（经纬度直径）',
  models_json MEDIUMTEXT COMMENT '已放置模型 JSON 数组 [{glbKey,name,lng,lat,rotDeg,scale}]',
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 默认场景：仅当表为空时插入（不覆盖编辑器已保存的场景）
INSERT INTO twin_scene (name, center_lng, center_lat, span_deg, models_json)
SELECT '星门港副通道', 97.8510, 24.0110, 0.006, '[]'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM twin_scene);

-- 可选菜单项：数字孪生配置编辑器（独立页面，幂等）
INSERT IGNORE INTO sys_menu (id, parent_id, name, url, icon, sort, type)
VALUES (28, 0, '数字孪生配置', '/twin/editor', 'AppstoreOutlined', 28, 'menu');
