// 菜单翻译映射：菜单树来自后端种子（sys_menu，name/url 见 backend/sql/02_base.sql），
// 前端不做接口改动，按"后端中文名 → 英文名"翻译；未命中的条目回退显示原名。
// 分组菜单（url 为 NULL 的目录）与叶子菜单统一按 name 命中。
export const MENU_TITLES_EN: Record<string, string> = {
  首页: "Home",
  国门大屏: "Gateway Screen",
  在途监管: "In-Transit Monitor",
  全景巡检: "Panorama Tour",
  通关分析: "Clearance Analytics",
  预警分析: "Warning Analytics",
  拥堵预警调度: "Congestion Dispatch",
  通关环节分析: "Clearance Process",
  全区运行情况: "Zone Operations",
  数据趋势: "Data Trends",
  货运高峰趋势: "Freight Peak Trends",
  商品淡旺季: "Product Seasonality",
  调度指挥: "Dispatch Command",
  调度指挥会议: "Command Meeting",
  设备看板: "Equipment Board",
  视频监控: "Video Surveillance",
  预警监测: "Warning Monitoring",
  监测预警配置: "Warning Rules",
  排班管理: "Scheduling",
  排班计划: "Shift Plan",
  排班审核: "Shift Review",
  系统管理: "System",
  用户管理: "User Management",
  低代码平台: "Low-Code Platform",
  表单设计器: "Form Designer",
  表单展示: "Form Showcase",
  智慧地图: "Smart Map"
};
