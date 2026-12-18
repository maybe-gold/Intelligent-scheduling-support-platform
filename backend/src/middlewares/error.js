/**
 * 全局错误兜底：SQL/业务异常 → { code:500, message }
 */
export function errorMiddleware(err, req, res, next) {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err.message);
  if (process.env.NODE_ENV !== "production") {
    console.error(err.stack);
  }
  if (res.headersSent) return next(err);
  res.fail(500, err.message || "服务异常");
}
