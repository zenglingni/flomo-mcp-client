# Flomo-MCP-Client 🤖

一个基于 **Model Context Protocol (MCP)** 的 TypeScript 智能体（Agent）客户端。它连接本地运行的 `flomo-mcp-server`，利用大语言模型（LLM）的 Function Calling 能力，实现“自然语言转工具调用”的完整闭环。

## ✨ 核心特性

- **标准 ReAct 循环**：实现 `Reasoning (思考) -> Acting (调用工具) -> Observation (获取结果) -> Summary (最终回答)` 的完整智能体工作流。
- **零硬编码安全架构**：敏感凭证（Token）与外部依赖路径（Server 绝对路径）完全抽离至环境变量（`.env`），防止开源泄露。
- **防呆设计与健壮性**：启动时自动进行文件路径校验，若配置错误会抛出友好且精准的 Error 提示，避免底层 `spawn` 报错。
- **异常反哺机制**：如果 MCP Server 执行工具失败（如参数格式错误），Client 会捕获异常并将其作为 `role: tool` 的内容反哺给大模型，触发大模型的**自我纠错重试**。

## 🏗️ 架构工作流

```text
[用户输入自然语言] 
       ↓
[Client (当前项目)] <--- (1. 请求大模型 + 提供工具 Schema) ---> [LLM (如 DeepSeek)]
       ↓
(2. 大模型返回 Tool Calls)
       ↓
[Client] === (3. 通过 Stdio 发送 JSON-RPC 请求) ===> [MCP Server (独立进程)]
                                                      ↓
                                            (4. 调用真实 API)
                                                      ↓
[Client] <== (5. 返回工具执行结果) ==================== [MCP Server]
       ↓
(6. 将结果反哺给大模型进行总结)
       ↓
[输出最终自然语言回答]
