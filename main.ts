import { Ollama, type Message } from "ollama";
import { toolMap, toolsSchema } from "./src/tools/index.js";


const messages: Message[] = [
    {
        role: "system",
        content:
            "You are a coding assistant working in a local repository. " +
            "Use tools to inspect files before answering. Do not guess file contents.",
    },
    { role: "user", content: "Read main.ts and explain what it does." },
];

const ctx = { workspaceRoot: process.cwd() };
const MAX_STEPS = 15;

const ollama = new Ollama({
    host: "https://parchment-crafter-goliath.ngrok-free.dev",
    headers: {
        "ngrok-skip-browser-warning": "true",
    },
});

for (let step = 0; step < MAX_STEPS; step++) {
    const res = await ollama.chat({
        model: "qwen2.5-coder:7b",
        messages,
        tools: toolsSchema,
        stream: false,
    });

    messages.push(res.message);

    const calls = res.message.tool_calls;
    if (!calls || calls.length === 0) {
        console.log(res.message.content);
        break;
    }

    for (const call of calls) {
        const tool = toolMap.get(call.function.name);
        const output = tool
            ? await tool.execute(call.function.arguments, ctx)
            : `Error: Unknown tool "${call.function.name}".`;

        console.log(`[tool] ${call.function.name}(${JSON.stringify(call.function.arguments)})`);

        messages.push({
            role: "tool",
            tool_name: call.function.name,
            content: output,
        });
    }
}