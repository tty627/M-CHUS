const fs = require('fs');
const path = require('path');

// 确保 logs 目录存在
const logsDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// 获取日志文件路径（按日期分割）
function getLogFilePath() {
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  return path.join(logsDir, `access-${date}.log`);
}

// 格式化时间
function formatTime(date) {
  return date.toISOString().replace('T', ' ').substring(0, 19);
}

// 获取客户端真实 IP
function getClientIP(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
         req.headers['x-real-ip'] ||
         req.connection?.remoteAddress ||
         req.socket?.remoteAddress ||
         req.ip ||
         'unknown';
}

// 日志中间件
function logger(req, res, next) {
  const startTime = Date.now();
  const requestTime = new Date();
  
  // 保存原始的 end 方法
  const originalEnd = res.end;
  
  res.end = function(chunk, encoding) {
    // 恢复原始方法并调用
    res.end = originalEnd;
    res.end(chunk, encoding);
    
    const responseTime = Date.now() - startTime;
    const clientIP = getClientIP(req);
    const method = req.method;
    const url = req.originalUrl || req.url;
    const statusCode = res.statusCode;
    const userAgent = req.headers['user-agent'] || '-';
    const contentLength = res.get('Content-Length') || '-';
    
    // 构建日志行
    const logLine = `[${formatTime(requestTime)}] ${clientIP} - "${method} ${url}" ${statusCode} ${contentLength} ${responseTime}ms "${userAgent}"\n`;
    
    // 输出到控制台
    const statusColor = statusCode >= 500 ? '\x1b[31m' : // 红色
                        statusCode >= 400 ? '\x1b[33m' : // 黄色
                        statusCode >= 300 ? '\x1b[36m' : // 青色
                        '\x1b[32m'; // 绿色
    console.log(`${statusColor}[${formatTime(requestTime)}]\x1b[0m ${clientIP} - ${method} ${url} ${statusColor}${statusCode}\x1b[0m ${responseTime}ms`);
    
    // 写入日志文件
    fs.appendFile(getLogFilePath(), logLine, (err) => {
      if (err) {
        console.error('写入日志文件失败:', err);
      }
    });
  };
  
  next();
}

module.exports = logger;
