import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import type { Logger } from "../logger/logger.ts";
import { PrismaClient } from "./generated/client.ts";

export interface Database {
    readonly client: PrismaClient;
    ping(): Promise<void>;
    disconnect(): Promise<void>;
}

export interface DatabaseOptions {
    /** Maximum pooled connections in Node (keep small behind PgBouncer). Default: 10. */
    maxConnections?: number;
    /** PostgreSQL schema used by Prisma queries. Default: "app". */
    schema?: string;
}

export function createDatabase(
    connstr: string,
    logger: Logger,
    options: DatabaseOptions = {},
): Database {
    const { maxConnections = 10, schema = "app" } = options;

    const pool = new pg.Pool({
        connectionString: connstr,
        max: maxConnections,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
    });

    pool.on("error", (err) => {
        logger.error({ err }, "unexpected idle database client error");
    });

    const adapter = new PrismaPg(pool, { schema });
    const client = new PrismaClient({
        adapter,
        log: [
            { emit: "event", level: "query" },
            { emit: "event", level: "info" },
            { emit: "event", level: "warn" },
            { emit: "event", level: "error" },
        ],
    });

    client.$on("query", (e) => {
        logger.debug({
            query: e.query,
            durationMs: e.duration,
        });
    });

    client.$on("info", (e) => {
        logger.debug({ target: e.target }, e.message);
    });

    client.$on("warn", (e) => {
        logger.warn({ target: e.target }, e.message);
    });

    client.$on("error", (e) => {
        logger.error({ target: e.target }, e.message);
    });

    return {
        client,
        async ping() {
            await client.$queryRaw`SELECT 1`;
        },
        async disconnect() {
            await client.$disconnect();
            await pool.end();
        },
    };
}
