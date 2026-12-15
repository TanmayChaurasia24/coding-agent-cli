
import {
    createAbortError,
    type GenerateRequest,
    type LLMClient,
    type LLMStreamChunk,
} from "./types.js";

export type ScriptedTurn = LLMStreamChunk[];


export class FakeLLMClient implements LLMClient {
    private readonly turns: ScriptedTurn[];
    private cursor = 0;
    public readonly recordedRequest: GenerateRequest[] = [];

    constructor(turns: ScriptedTurn[]) {
        this.turns = turns;
    }

    async *generate(request: GenerateRequest, signal?: AbortSignal): any {
        if (signal?.aborted) {
            throw createAbortError();
        }

        this.recordedRequest.push({
            messages: structuredClone(request.messages),
            tools: structuredClone(request.tools)
        })

        const turn = this.turns[this.cursor];
        if (!turn) {
            throw new Error(`FakeLLMClient: no scripted response for call #${this.cursor + 1}`,)
        }

        this.cursor++;

        for (const chunk of turn) {
            if (signal?.aborted) {
                throw createAbortError();
            }

            await Promise.resolve()
            if (signal?.aborted) {
                throw createAbortError();
            }
            yield chunk;

        }
    }

}
