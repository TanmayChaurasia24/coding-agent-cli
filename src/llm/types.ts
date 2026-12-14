import type { ToolDefinition } from "../tools/types.js";

export interface TextBlock {
    type: "text";
    text: string;
}

export interface ToolCallBlock {
    type: "tool_call";
    id: string;
    name: string;
    args: unknown;
    rawArgs?: string;
}

export interface ToolResultBlock {
    type: "tool_result";
    callId: string;
    name: string;
    content: string;
    isError?: boolean;
}

export type SystemMessage = {
    role: "system";
    content: string;
}

export type UserMessage = {
    role: "user";
    content: TextBlock[]
}

export type AssistantMessage = {
    role: "assistant";
    content: (TextBlock | ToolCallBlock)[];
}

export type ToolMessage = {
    role: "tool";
    content: ToolResultBlock[];
}

export type AgentMessage = SystemMessage | UserMessage | AssistantMessage | ToolMessage;

export type LLMStreamChunk =
    | { type: "text_delta"; text: string }
    | { type: "tool_call_start"; id: string; name: string }
    | { type: "tool_call_delta"; id: string; argsDelta: string }
    | { type: "tool_call"; id: string; name: string; args: unknown }
    | { type: "done" }

export interface GenerateRequest {
    messages: readonly AgentMessage[];
    tools: readonly ToolDefinition[];
}

export interface LLMClient {
    generate(
        request: GenerateRequest,
        signal?: AbortSignal
    ): AsyncGenerator<LLMStreamChunk>
}

export function createAbortError(message = "Operation aborted"): Error {
    const err = new Error(message);
    err.name = "AbortError";
    return err;
}

export function isAbortError(err: unknown): boolean {
    return err instanceof Error && err.name === "AbortError"
}