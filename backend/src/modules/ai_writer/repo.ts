import type { Database } from "../../shared/database/sql.ts";
import type { DescriptionInput } from "./prompt.ts";

export interface NewAiGeneration {
    userId: string | null;
    kind: "product_description";
    input: DescriptionInput;
    output: string | null;
    status: "ok" | "error";
    errorCode: string | null;
    model: string;
    latencyMs: number;
}

export interface AiGeneration extends NewAiGeneration {
    id: string;
    createdAt: Date;
}

/** Riwayat hasil layanan AI generatif (tabel `app.ai_generations`, 003_ai_generations.sql). */
export interface AiRepo {
    insert(g: NewAiGeneration): Promise<AiGeneration>;
    /** Riwayat terbaru lebih dulu. */
    recent(limit: number): Promise<AiGeneration[]>;
}

interface Row {
    id: string;
    user_id: string | null;
    kind: "product_description";
    input: DescriptionInput;
    output: string | null;
    status: "ok" | "error";
    error_code: string | null;
    model: string;
    latency_ms: number;
    created_at: Date;
}

const toRecord = (r: Row): AiGeneration => ({
    id: r.id,
    userId: r.user_id,
    kind: r.kind,
    input: r.input,
    output: r.output,
    status: r.status,
    errorCode: r.error_code,
    model: r.model,
    latencyMs: r.latency_ms,
    createdAt: r.created_at,
});

export function createAiRepo(sql: Database): AiRepo {
    return {
        async insert(g) {
            const [row] = await sql<Row[]>`
                INSERT INTO app.ai_generations
                    (user_id, kind, input, output, status, error_code, model, latency_ms)
                VALUES (${g.userId}, ${g.kind}, ${sql.json(g.input as unknown as postgresJson)},
                        ${g.output}, ${g.status}, ${g.errorCode}, ${g.model}, ${g.latencyMs})
                RETURNING *`;
            return toRecord(row as Row);
        },
        async recent(limit) {
            const rows = await sql<Row[]>`
                SELECT * FROM app.ai_generations ORDER BY created_at DESC, id LIMIT ${limit}`;
            return rows.map(toRecord);
        },
    };
}

type postgresJson = Parameters<Database["json"]>[0];

/** Versi memori untuk tes dan untuk server tanpa database. */
export function createMemoryAiRepo(): AiRepo & { all(): AiGeneration[]; clear(): void } {
    let rows: AiGeneration[] = [];
    let seq = 0;
    return {
        async insert(g) {
            seq += 1;
            const record: AiGeneration = {
                ...structuredClone(g),
                id: `00000000-0000-4000-a000-${String(seq).padStart(12, "0")}`,
                createdAt: new Date(Date.now() + seq),
            };
            rows.push(record);
            return structuredClone(record);
        },
        async recent(limit) {
            return [...rows]
                .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
                .slice(0, limit)
                .map((r) => structuredClone(r));
        },
        all: () => rows.map((r) => structuredClone(r)),
        clear: () => {
            rows = [];
        },
    };
}
