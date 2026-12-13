export interface JsonSchemaProperty {
    type: "string" | "number" | "integer" | "boolean" | "array" | "object";
    description?: string;
    enum?: readonly (string | number | boolean)[];
    minimum?: number;
    maximum?: number;
    minLength?: number;
    items?: JsonSchemaProperty;
}

export interface ToolParametersSchema {
    type: "object";
    properties: Record<string, JsonSchemaProperty>;
    required?: readonly string[];
}

export interface ToolDefinition {
    name: string;
    description: string;
    parameters: ToolParametersSchema;
}

export interface ToolContext {
    workspaceRoot: string;
    signal?: AbortSignal;
}

export interface ToolResult {
    content: string;
    isError?: boolean;
}

export interface AgentTool {
    name: string;
    description: string;
    parameters: ToolParametersSchema;
    requiresApproval?: boolean;
    execute: (
        args: Record<string, unknown>,
        ctx: ToolContext,
    ) => Promise<ToolResult>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateProperty(
    key: string,
    value: unknown,
    prop: JsonSchemaProperty,
): string | null {
    switch (prop.type) {
        case "string":
            if (typeof value !== "string") {
                return `Field "${key}" must be a string.`;
            }
            if (prop.minLength !== undefined && value.length < prop.minLength) {
                return `Field "${key}" must be at least ${prop.minLength} characters.`;
            }
            break;
        case "number":
            if (typeof value !== "number" || !Number.isFinite(value)) {
                return `Field "${key}" must be a finite number.`;
            }
            if (prop.minimum !== undefined && value < prop.minimum) {
                return `Field "${key}" must be >= ${prop.minimum}.`;
            }
            if (prop.maximum !== undefined && value > prop.maximum) {
                return `Field "${key}" must be <= ${prop.maximum}.`;
            }
            break;
        case "integer":
            if (typeof value !== "number" || !Number.isInteger(value)) {
                return `Field "${key}" must be an integer.`;
            }
            if (prop.minimum !== undefined && value < prop.minimum) {
                return `Field "${key}" must be >= ${prop.minimum}.`;
            }
            if (prop.maximum !== undefined && value > prop.maximum) {
                return `Field "${key}" must be <= ${prop.maximum}.`;
            }
            break;
        case "boolean":
            if (typeof value !== "boolean") {
                return `Field "${key}" must be a boolean.`;
            }
            break;
        case "array":
            if (!Array.isArray(value)) {
                return `Field "${key}" must be an array.`;
            }
            break;
        case "object":
            if (!isPlainObject(value)) {
                return `Field "${key}" must be an object.`;
            }
            break;
    }

    if (prop.enum && !prop.enum.includes(value as string | number | boolean)) {
        return `Field "${key}" must be one of: ${prop.enum.join(", ")}.`;
    }

    return null;
}

/**
 * Validates raw tool arguments against a tool's JSON Schema parameters.
 * Returns null if valid, or a descriptive error message if invalid.
 */
export function validateToolArgs(
    schema: ToolParametersSchema,
    args: unknown,
): string | null {
    if (!isPlainObject(args)) {
        return "Arguments must be a JSON object.";
    }

    for (const reqKey of schema.required ?? []) {
        if (args[reqKey] === undefined) {
            return `Missing required argument "${reqKey}".`;
        }
    }

    for (const [key, value] of Object.entries(args)) {
        if (value === undefined) continue;
        const propSchema = schema.properties[key];
        if (!propSchema) {
            return `Unknown argument "${key}".`;
        }
        const error = validateProperty(key, value, propSchema);
        if (error) return error;
    }

    return null;
}
