import fs from "node:fs/promises"
import path from "node:path"
import type { AgentTool } from "./types.js"


function resolveSafePath(workspaceRoot: string, targetPath: string): string {
    const root = path.resolve(workspaceRoot);
    const resolved = path.resolve(root, targetPath);

    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
        throw new Error(`Access denied: "${targetPath}" is outside workspace`);
    }

    return resolved;
}

export const readFileTool: AgentTool = {
    schema: {
        type: "function",
        function: {
            name: "read_file",
            description: "Read lines from a UTF-8 text file inside the workspace. Returns line-numbered content",
            parameters: {
                type: "object",
                required: ["path"],
                properties: {
                    path: {
                        type: "string",
                        description: "relative path to the file from the workspace root"
                    },
                    startline: {
                        type: "number",
                        description: "line number to start reading from 1-indexed, default is 1"
                    },
                    endline: {
                        type: "number",
                        description: "1-based inclusive end line (max 200 lines per read)"
                    }
                }
            }
        }
    },


    async execute(args, ctx) {
        if (typeof args.path !== "string" || args.path.trim() === "") {
            return "Error: 'path' must be a non-empty string"
        }

        try {
            const fullPath = resolveSafePath(ctx.workspaceRoot, args.path);
            const raw = await fs.readFile(fullPath, "utf-8");
            const lines = raw.split(/\r?\n/);

            const start = typeof args.startline === "number" && args.startline >= 1 ? Math.floor(args.startline) : 1;

            const requestedEnd = typeof args.endline === "number" && args.endline >= start ? Math.floor(args.endline) : start + 199;

            const end = Math.min(requestedEnd, start + 199, lines.length);

            const slice = lines.slice(start - 1, end).map((line, i) => `${start + i}: ${line}`).join("\n");

            const truncatedNote =
                end < lines.length
                    ? `\n... (showing lines ${start}-${end} of ${lines.length})`
                    : "";

            return slice + truncatedNote;

        } catch (err) {
            return `Error reading "${args.path}": ${err instanceof Error ? err.message : String(err)
                }`;
        }
    }
}
