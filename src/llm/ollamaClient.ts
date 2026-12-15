// its an adapter between our coding agent and ollama api server


import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Ollama, type Message as OllamaMessage, type Tool as OllamaTool } from "ollama";
import type { ToolDefinition, } from "../tools/types.js";
import {
    createAbortError,
    type AgentMessage,
    type GenerateRequest,
    type LLMClient,
    type LLMStreamChunk,
} from "./types.js"

export interface OllamaClientConfig {
    host?: string;
    model: string;
    headers?: Record<string, string>;
    logFile?: string;
}

// it is teh helper function that will convert the messages to the ollama messages basically its the way in which ollama accepts messages 
function toOllamaMessages(messages: readonly AgentMessage[]): OllamaMessage[] {
    const out: OllamaMessage[] = [];

    for (const msg of messages) {
        if (msg.role === "system") {
            out.push({
                role: "system",
                content: msg.content
            })
            continue;
        }

        if (msg.role === "user") {
            const text = msg.content.map((b) => b.text).join("");
            out.push({
                role: "user",
                content: text
            })
        }

        if (msg.role === "assistant") {
            const textParts: string[] = [];
            const toolCalls: NonNullable<OllamaMessage["tool_calls"]> = [];

            for (const block of msg.content) {
                if (block.type === "text") {
                    textParts.push(block.text);
                } else if (block.type === "tool_call") {
                    const args = typeof block.args === "object" && block.args !== null && !Array.isArray(block.args) ? (block.args as Record<string, unknown>) : {};

                    toolCalls.push({
                        function: {
                            name: block.name,
                            arguments: args
                        }
                    })
                }
            }

            const assistantMsg: OllamaMessage = {
                role: "assistant",
                content: textParts.join("")
            };

            if (toolCalls.length > 0) {
                assistantMsg.tool_calls = toolCalls;
            }

            out.push(assistantMsg);
            continue;
        }

        if (msg.role === "tool") {
            for (const block of msg.content) {
                out.push({
                    role: "tool",
                    tool_name: block.name,
                    content: block.content
                })
            }
        }

    }
    return out;
}

function toOllamaTools(tools: readonly ToolDefinition[]): OllamaTool[] {
    return tools.map((tool) => {
        const properties: any = {};
        for (const [key, prop] of Object.entries(tool.parameters.properties)) {
            properties[key] = {
                type: prop.type,
                ...(prop.description !== undefined
                    ? { description: prop.description }
                    : {}),
                ...(prop.enum !== undefined ? { enum: [...prop.enum] } : {}),
                ...(prop.items !== undefined ? { items: prop.items } : {}),
            };
        }

        return {
            type: "function",
            function: {
                name: tool.name,
                description: tool.description,
                parameters: {
                    type: "Object",
                    properties,
                    ...(tool.parameters.required !== undefined
                        ? { required: [...tool.parameters.required] }
                        : {}),
                },
            }
        }
    })
}

async function appendDebugLog(
    logFile: string | undefined,
    entry: Record<string, unknown>,
): Promise<void> {
    if (!logFile) return;
    try {
        await fs.mkdir(path.dirname(path.resolve(logFile)), { recursive: true });
        await fs.appendFile(
            logFile,
            JSON.stringify({ timestamp: new Date().toISOString(), ...entry }) + "\n",
            "utf8",
        );
    } catch {
        // Logging failures must never break the agent loop.
    }
}

export class OllamaLLMClient implements LLMClient {
    private readonly client: Ollama;
    private readonly model: string;
    private readonly logFile: string | undefined;

    constructor(config: OllamaClientConfig) {
        this.model = config.model;
        this.logFile = config.logFile;
        this.client = new Ollama({
            ...(config.host !== undefined ? { host: config.host } : {}),
            ...(config.headers !== undefined ? { headers: config.headers } : {}),
        });
    }

    async *generate(request: GenerateRequest, signal?: AbortSignal): any {
        if (signal?.aborted) {
            throw createAbortError();
        }

        const ollamaMessage = toOllamaMessages(request.messages);
        const ollamaTools = toOllamaTools(request.tools);

        await appendDebugLog(this.logFile, {
            type: "request",
            model: this.model,
            messages: ollamaMessage,
            tools: ollamaTools
        });

        const stream = await this.client.chat({
            model: this.model,
            messages: ollamaMessage,
            tools: ollamaTools,
            stream: true,
        })

        const onAbort = () => {
            stream.abort();
        };

        signal?.addEventListener("abort", onAbort, { once: true });

        let fullText = "";
        const collectedCalls: {
            id: string;
            name: string;
            args: unknown;
        }[] = [];

        try {
            for await (const chunk of stream) {
                if (signal?.aborted) throw createAbortError();

                const content = chunk.message?.content;
                if (typeof content === "string" && content.length > 0) {
                    fullText += content;
                    yield {
                        type: "text_delta",
                        text: content
                    }
                }

                const toolsCalls = chunk.message?.tool_calls;
                if (Array.isArray(toolsCalls)) {
                    for (const tc of toolsCalls) {
                        const call = {
                            id: crypto.randomUUID(),
                            name: tc.function.name,
                            args: tc.function.arguments ?? {},
                        };

                        collectedCalls.push(call);
                        yield {
                            type: "tool_call",
                            id: call.id,
                            name: call.name,
                            args: call.args,
                        }
                    }
                }
            }
            if (signal?.aborted) {
                throw createAbortError();
            }

            await appendDebugLog(this.logFile, {
                type: "response",
                model: this.model,
                text: fullText,
                toolCalls: collectedCalls,
            });

            yield { type: "done" };
        } catch (err) {
            if (signal?.aborted) {
                throw createAbortError();
            }
            throw err;
        } finally {
            signal?.removeEventListener("abort", onAbort);
        }

    }
}