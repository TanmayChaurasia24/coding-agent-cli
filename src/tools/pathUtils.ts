import path from "node:path"

export function resolveSafePath(workspaceRoot: string, targetPath: string): string {
    const root = path.resolve(workspaceRoot);
    const resolved = path.resolve(root, targetPath);

    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
        throw new Error(`Access denied: "${targetPath}" is outside workspace`);
    }

    return resolved;
}