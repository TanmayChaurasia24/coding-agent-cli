import crypto from "node:crypto";
import type { AgentMessage } from "./types.js";
import { Ollama, type Message as OllamaMessage, type Tool as OllamaTool } from "ollama";


function toOllamaMessages(messages: readonly AgentMessage[]): OllamaMessage[] {
    const out: OllamaMessage[] = [];

    for (const msg of messages) {
        if (msg.role === "system") {

        }

        if (msg.role === "user") {

        }

        if (msg.role === "assistant") {

        }

        if (msg.role === "tool") {

        }
    }
}