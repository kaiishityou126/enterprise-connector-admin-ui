/**
 * McpWebhookController · 1 endpoint
 *
 * 后端类: com.sea.star.ai.ec.enterprise.connector.mcp.McpWebhookController
 * POST /internal/callback · 异步任务自回调入口
 * 走 X-Callback-Secret 头 (常量时间比较), 不走 MCP Bearer Token
 *
 * 这个端点【不需要 UI】, 它是后端 AsyncTaskService 完成时回 POST 给 callback_url 用的。
 * 这里保留接口签名仅为类型完整性 (前端不应该调用此端点)。
 */
export const __mcpWebhookCovered = '36. POST /internal/callback (server-internal, no UI required)';
