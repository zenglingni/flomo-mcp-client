import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import OpenAI from "openai";
import * as dotenv from "dotenv";
import * as fs from "fs";

// 1. 加载环境变量
dotenv.config();

// 初始化大模型客户端
const llmClient = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: process.env.DEEPSEEK_BASE_URL,
});

async function main() {
  // 2. 读取并校验服务端路径与 Token 配置
  const serverPath = process.env.MCP_SERVER_PATH;
  const flomoApiUrl = process.env.FLOMO_API_URL;

  if (!serverPath || !fs.existsSync(serverPath)) {
    throw new Error(`❌ 找不到 MCP Server 文件，请检查 .env 中的 MCP_SERVER_PATH 是否正确: ${serverPath}`);
  }
  if (!flomoApiUrl) {
    throw new Error("❌ 请在 .env 中配置 FLOMO_API_URL");
  }

  // 3. 配置如何启动并连接 Server 子进程
  const transport = new StdioClientTransport({
    command: "node",
    args: [serverPath], // 通过参数传入脚本路径
    env: {
      ...process.env, // 继承系统环境变量（必须，否则 Node 可能找不到路径）
      FLOMO_API_URL: flomoApiUrl, // 将 Token 安全注入到 Server 进程中
    },
  });

  // 4. 实例化 MCP Client 并建立连接
  const client = new Client(
    { name: "my-flomo-client", version: "1.0.0" },
    { capabilities: {} }
  );
  
  console.log("⏳ 正在连接 MCP Server...");
  await client.connect(transport);
  console.log("✅ MCP Server 连接成功！\n");

  // 5. 获取 Server 提供的工具，并转换为大模型能理解的 Schema
  const toolsResponse = await client.listTools();
  const openaiTools = toolsResponse.tools.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description || "",
      parameters: tool.inputSchema,
    },
  }));

  // 6. 定义用户提问，开始 ReAct 循环
  const userQuery = "帮我往 flomo 里写一条笔记，内容是：今天终于把 Client 的敏感信息全部抽离到环境变量了，非常有安全感！标签是 #MCP #安全架构";
  console.log(`👤 用户提问: ${userQuery}\n`);
  
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "user", content: userQuery },
  ];

  while (true) {
    // 请求大模型
    const response = await llmClient.chat.completions.create({
      model: "deepseek-chat",
      messages: messages,
      tools: openaiTools,
      tool_choice: "auto",
    });

    const llmMsg = response.choices[0].message;
    messages.push(llmMsg); // 保存大模型的回复到上下文

    // 如果大模型没有调用工具，说明任务完成，退出循环
    if (!llmMsg.tool_calls || llmMsg.tool_calls.length === 0) {
      console.log(`\n✨ Agent 最终回答:\n${llmMsg.content}`);
      break;
    }

    // 如果大模型要求调用工具，依次执行
    for (const toolCall of llmMsg.tool_calls) {
      const toolName = toolCall.function.name;
      let toolArgs: any = {};
      
      try {
        toolArgs = JSON.parse(toolCall.function.arguments);
      } catch (e) {
        console.error("❌ 解析参数失败:", e);
      }

      console.log(`🔨 准备执行 MCP 工具: [${toolName}]`);
      console.log(`📦 传入参数:`, toolArgs);

      try {
        // 发送 JSON-RPC 请求给 Server 执行工具
        const result = await client.callTool({
          name: toolName,
          arguments: toolArgs,
        });

        // 提取 Server 返回的文本结果
        const resultText = (result.content as any)[0].text;
        console.log(`✅ Server 返回: ${resultText}\n`);

        // 将成功结果反哺给大模型
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: resultText,
        });
      } catch (error: any) {
        console.error(`❌ 工具执行失败:`, error.message);
        // 如果工具执行报错，将报错信息反哺给大模型，触发自我纠错
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: `Execution Error: ${error.message}`,
        });
      }
    }
  }

  // 优雅关闭连接
  await client.close();
}

main().catch((error) => {
  console.error("Fatal Error:", error);
  process.exit(1);
});