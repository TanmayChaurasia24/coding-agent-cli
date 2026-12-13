import type { Tool } from "ollama";
import type { AgentTool } from "./types.js"
import { readFileTool } from "./readFile.js";
import { listFilesTools } from "./listFiles.js";

const allTools: AgentTool[] = [
    readFileTool,
    listFilesTools
];

export const toolsSchema: Tool[] = allTools.map((t) => t.schema);

export const toolMap = new Map<string, AgentTool>(
    allTools.map((t) => [t.schema.function.name ?? "", t])
)