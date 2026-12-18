// Deklarasi minimal modul bawaan runtime Cloudflare Workers (tidak ada di @types/node).
declare module "cloudflare:node" {
    export function httpServerHandler(options: { port: number }): {
        fetch(request: Request, env: unknown, ctx: unknown): Promise<Response>;
    };
}
declare module "cloudflare:workers" {
    export class DurableObject {
        protected env: unknown;
    }
}
