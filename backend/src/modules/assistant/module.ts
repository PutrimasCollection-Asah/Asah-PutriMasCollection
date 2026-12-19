import { Router } from "express";
import t from "typebox";
import { type RateLimit, rateLimit } from "../../middlewares/rate_limit.ts";
import { type ValidatedHandler, withValidation } from "../../middlewares/validation.ts";
import { AiNotConfigured } from "../ai_writer/gemini.ts";
import type { ProductAnswerer } from "./rag.ts";

export interface AssistantDeps {
    /** `null` jika Workers AI/Vectorize tidak tersedia (mis. server lokal): browser memakai jawaban katalog. */
    answerer: ProductAnswerer | null;
    limits: { answer: RateLimit };
    timeoutMs: number;
}

export const answerSchema = {
    body: t.Object(
        { question: t.String({ minLength: 3, maxLength: 200 }) },
        { additionalProperties: false },
    ),
};

/**
 * Dipasang di `/v1/assistant`. Publik, dibatasi per IP karena memakai kuota Workers AI.
 *
 *   POST /v1/assistant/answer   { question } → { answer, products: [slug], model }
 */
export function assistantRoutes(deps: AssistantDeps) {
    const routes = Router();
    const answer: ValidatedHandler<typeof answerSchema> = async (_req, res) => {
        if (!deps.answerer) throw new AiNotConfigured("Asisten AI belum aktif di server ini.");
        const question = res.locals.input.body.question.replace(/\s+/g, " ").trim();
        const result = await deps.answerer.answer(question, AbortSignal.timeout(deps.timeoutMs));
        res.status(200).json(result);
    };
    routes.post(
        "/answer",
        rateLimit(deps.limits.answer, "assistant-answer"),
        withValidation(answerSchema),
        answer,
    );
    return routes;
}

export function createAssistantDeps(answerer: ProductAnswerer | null): AssistantDeps {
    return { answerer, limits: { answer: { points: 12, duration: 10 * 60 } }, timeoutMs: 15_000 };
}
