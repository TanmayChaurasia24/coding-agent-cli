import fs from "node:fs/promises"
import path from "node:path";
import type { AgentTool } from "./types.js"
import { Dirent } from "node:fs";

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
    },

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

            async function walk(currentDir: string, depth: number): Promise<void> {
                if (truncated) return;

                const dirents = await fs.readdir(currentDir, {
                    withFileTypes: true
                });

                dirents.sort((a, b) => {
                    if (a.isDirectory() !== b.isDirectory()) {
                        return a.isDirectory() ? -1 : 1;
                    }

                    return a.name.localeCompare(b.name);
                });


                for (const entry of dirents) {
                    if (entry.isDirectory() && IGNORED_DIRS.has(entry.name)) continue

                    if (results.length >= MAX_ENTRIES) {
                        truncated = true;
                        break;
                    }

                    const entryFullPath = path.join(currentDir, entry.name);
                    const relPath = path.relative(workspaceRoot, entryFullPath).split(path.sep).join("/");


                    if (entry.isDirectory()) {
                        results.push(`${relPath}/`);

                        if (depth < maxDepth) {
                            await walk(entryFullPath, depth + 1);
                        }
                    } else {
                        results.push(relPath);
                    }
                }
            }


            await walk(fullTargetPath, 1);

            if (results.length === 0) {
                return `(empty directory: "${targetPath}")`;
            }

            const truncationNote = truncated
                ? `\n... (truncated at ${MAX_ENTRIES} entries; pass a more specific 'path' or smaller 'maxDepth')`
                : "";

            return results.join("\n") + truncationNote;
        } catch (error) {
            return `Error listing "${targetPath}": ${error instanceof Error ? error.message : String(error)}`;
        }
    }
}