import "dotenv/config";
import { validate } from "../validation/validation.ts";
import { env } from "./schema.ts";

export function createConfig() {
    return validate(env, process.env);
}
