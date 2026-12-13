import type { Tool } from "ollama";
import type { AgentTool, ToolDefinition } from "./types.js"
import { readFileTool } from "./readFile.js";
import { listFilesTools } from "./listFiles.js";

export interface ToolRegistry {
    get(name: string): AgentTool | undefined;
    list(): AgentTool[];
    definitions(): ToolDefinition[];
}

export function createToolRegistry(tools: readonly AgentTool[]): ToolRegistry {
    const map = new Map<string, AgentTool>();

    for (const tool of tools) {
        if (map.has(tool.name)) {
            throw new Error(`Duplicate tool registration: "${tool.name}"`);
        }
        map.set(tool.name, tool);
    }

    return {
        get: (name) => map.get(name),
        list: () => Array.from(map.values()),
        definitions: () => Array.from(map.values()).map((tool) => ({
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters
        }))
    }
}

export const defaultTools: AgentTool[] = [
    listFilesTools,
    readFileTool
];

export const defaultToolRegistry = createToolRegistry(defaultTools);