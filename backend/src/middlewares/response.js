/**
 * 统一响应包装：{ code, data, message }，成功 code=200（前端 http.ts 解包 data）
 */
export function responseMiddleware(req, res, next) {
  res.ok = (data = null, message = "success") => {
    res.json({ code: 200, data, message });
  };
  res.fail = (code = 500, message = "服务异常") => {
    res.json({ code, data: null, message });
  };
  next();
}
