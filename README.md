这是一份专为你的 **`flomo-mcp-client`** 项目定制的 `README.md`。

它不仅说明了如何运行这个客户端，更突出了你在代码中实现的**安全架构、ReAct 循环机制和异常容错能力**，非常适合作为开源项目展示或写进简历。

请在你的 `flomo-mcp-client` 根目录下新建 `README.md` 文件，粘贴以下内容：

---

```markdown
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
```

## 🛠️ 快速开始

### 1. 前置准备
确保你已经成功克隆并编译了服务端项目 [`flomo-mcp-server`](../flomo-mcp-server)，并拿到了它的编译产物 `build/index.js` 的**绝对路径**。

### 2. 安装依赖
```bash
npm install
```

### 3. 配置环境变量
复制 `.env.example` 为 `.env` 并填入你的真实配置：

```env
# 大模型配置 (以 DeepSeek 为例)
DEEPSEEK_API_KEY=sk-你的真实大模型Key
DEEPSEEK_BASE_URL=https://api.deepseek.com

# flomo Webhook Token
FLOMO_API_URL=https://flomoapp.com/iwh/你的真实token/

# MCP Server 绝对路径 (⚠️ 必须使用绝对路径)
MCP_SERVER_PATH=/你的绝对路径/flomo-mcp-server/build/index.js
```

### 4. 运行客户端
```bash
npm start
```

**预期终端输出：**
```text
⏳ 正在连接 MCP Server...
✅ MCP Server 连接成功！

👤 用户提问: 帮我往 flomo 里写一条笔记，内容是：今天测试了 TypeScript 版的 MCP Client，太爽了！标签是 #MCP #TypeScript

🔨 准备执行 MCP 工具: [write_note]
📦 传入参数: { content: '今天测试了 TypeScript 版的 MCP Client，太爽了！\n\n#MCP #TypeScript' }
✅ Server 返回: Write success: {"code":0,"message":"已记录","memo":...}

✨ Agent 最终回答:
笔记已经成功写入 flomo ✅
- **内容**：今天测试了 TypeScript 版的 MCP Client，太爽了！
- **标签**：#MCP #TypeScript
- **链接**：[查看这条笔记](https://v.flomoapp.com/mine/?memo_id=...)
```

## 🧗‍♂️ 工程化实践与避坑指南

### 1. 为什么要把 `StdioClientTransport` 的配置放入环境变量？
如果直接在代码里写死 `args: ["/Users/xxx/build/index.js"]`，一旦推送到开源仓库，不仅暴露了本地目录结构，其他人克隆后也无法运行。
本项目将路径提取为 `MCP_SERVER_PATH`，并在启动前使用 Node 的 `fs.existsSync()` 进行预检。

### 2. `env` 继承陷阱
在启动 Server 子进程时，如果只传 `env: { FLOMO_API_URL: "xxx" }`，会导致子进程丢失系统的 `PATH` 等环境变量，导致 `node` 命令找不到。
**正确姿势**：
```typescript
env: {
  ...process.env, // 必须继承系统环境变量
  FLOMO_API_URL: process.env.FLOMO_API_URL || "",
}
```

### 3. 隐藏的安全风险
**绝对不要**将 `.env` 文件提交到 Git。项目已配置 `.gitignore` 忽略它。如果 Token 泄露，任何人都可以向你的 flomo 账户写入垃圾笔记。

## 📄 License
MIT
```

---

### 🚀 最终的上传动作

写好 `README.md` 后，在终端执行：
```bash
git add README.md .env.example .gitignore
git commit -m "docs: add comprehensive README and env template"
git push origin main
```

现在，你的 GitHub 上就有了一对完美的双剑合璧项目：
1. **`flomo-mcp-server`**：展示了你对**底层协议、契约校验（Zod）、自动化测试（Vitest）和 CI/CD** 的深度掌握。
2. **`flomo-mcp-client`**：展示了你对 **AI Agent 架构（ReAct）、安全配置管理和系统集成**的实战能力。

