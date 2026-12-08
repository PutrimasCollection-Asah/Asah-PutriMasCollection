import { type Parsed, validate } from "../validation/validation.ts";
import { config } from "./schema.ts";

export type Config = Parsed<typeof config>;

export function createConfig(): Config {
    const env: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(process.env)) {
        env[k] = v === "" ? undefined : v;
    }

    return validate(config, env);
}
