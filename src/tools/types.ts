import type { Tool } from "ollama"

export interface ToolContext {
    workspaceRoot: string;
}

export interface AgentTool {
    schema: Tool;
    requiresApproval?: boolean;
    execute: (
        args: Record<string, unknown>,
        ctx: ToolContext,
    ) => Promise<string>;
}