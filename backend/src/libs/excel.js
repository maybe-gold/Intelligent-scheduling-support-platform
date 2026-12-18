import ExcelJS from "exceljs";

/**
 * 通用 xlsx 导出：columns 与列表页同源（SQL 中文别名即表头）
 * @param {import('express').Response} res
 * @param {Array<{title: string, key: string}>} columns
 * @param {Array<object>} rows
 * @param {string} fileName
 */
export async function exportXlsx(res, columns, rows, fileName) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "星枢口岸智能调度支撑平台（演示）";
  wb.created = new Date();

  const ws = wb.addWorksheet(fileName.slice(0, 28) || "导出");
  ws.columns = columns.map((c) => ({
    header: c.title,
    key: c.key,
    width: Math.max(10, Math.min(30, c.title.length * 2.4 + 4))
  }));

  // 表头样式
  ws.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00599C" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];

  rows.forEach((r) => {
    const item = {};
    columns.forEach((c) => (item[c.key] = r[c.key] ?? ""));
    ws.addRow(item);
  });

  const buf = await wb.xlsx.writeBuffer();
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${encodeURIComponent(fileName)}.xlsx"`
  );
  res.end(Buffer.from(buf));
}
