import { Ollama } from "ollama";

const ollama = new Ollama({
    host: "https://parchment-crafter-goliath.ngrok-free.dev",
    headers: {
        "ngrok-skip-browser-warning": "true",
    },
});

const response = await ollama.chat({
    model: "qwen2.5-coder:7b",
    messages: [{ role: "user", content: "Hello from my Mac!" }],
    stream: true,
});

console.log("Connected, waiting for stream...");
for await (const chunk of response) {
    if (chunk.message.thinking) {
        process.stdout.write(chunk.message.thinking);
    }
    if (chunk.message.content) {
        process.stdout.write(chunk.message.content);
    }
}