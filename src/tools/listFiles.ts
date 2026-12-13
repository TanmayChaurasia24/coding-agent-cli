import fs from "node:fs/promises"
import path from "node:path";
import type { AgentTool } from "./types.js"

const IGNORED_DIRS = new Set([
    "node_modules",
    ".git",
    ".next",
    "out",
    "dist",
    "build",
    "coverage",
    ".DS_Store",
    "Thumbs.db",
    ".vscode",
    ".idea",
    ".log",
]);

const DEFAULT_MAX_DEPTH = 3;
const MAX_ALLOWED_DEPTH = 5;
const MAX_ENTRIES = 200;

function resolveSafePath(workspaceRoot: string, targetPath: string): string {
    const root = path.resolve(workspaceRoot);
    const resolved = path.resolve(root, targetPath);

    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
        throw new Error(`Acess denied "${targetPath}" is outside workspace`);
    }

    return resolved;
}

export const listFilesTools: AgentTool = {
    schema: {
        type: "function",
        function: {
            name: "list_files",
            description:
                "list files and directories inside the workspace" +
                "skips build/dependency folders like node modules and .git etc..." +

                "directories end with '/'.",

            parameters: {
                type: "object",
                properties: {
                    path: {
                        type: "string",
                        description: "relative directory path from workspace root (defaults to '.' for root)"
                    },

                    maxDepth: {
                        type: "number",
                        description: "how many folders levels deep to list (default: 3, max: 5)"
                    }
                },
            },
        }
    }

    async execute(args, ctx) {
        if (args.path !== undefined && typeof args.path !== "string") {
            return "Error: 'path' must be a string";
        }

        const targetPath = typeof args.path === "string" && args.path.trim() !== "" ? args.path.trim() : ".";

        let maxDepth = DEFAULT_MAX_DEPTH;
        if (args.maxDepth !== undefined) {
            if (typeof args.maxDepth !== "number" || !Number.isFinite(args.maxDepth) || args.maxDepth < 1) {
                return "Error: maxDepth must be a positive integer";
            }

            maxDepth = Math.min(Math.floor(args.maxDepth), MAX_ALLOWED_DEPTH);
        }

        try {
            const fullTargetPath = resolveSafePath(ctx.workspaceRoot, targetPath);
            const workspaceRoot = path.resolve(ctx.workspaceRoot);

            const stats = await fs.stat(fullTargetPath);
            if (!stats.isDirectory()) {
                return `Error: "${targetPath}" is not a directory`;
            }

            const results: string[] = [];
            let truncated = false;
        } catch (error) {

        }
    }
}