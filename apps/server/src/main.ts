import { createServer } from "./server.ts";
import { createConfig } from "./shared/config/config.ts";
import { createLogger } from "./shared/logger/logger.ts";

function main() {
    const conf = createConfig();
    const root = createLogger();

    const server = createServer(root);
    server.listen(conf.PORT, conf.HOST, () => {
        if (process.stdout.isTTY) {
            process.stdout.write(
                `  \x1b[93mServer running on \x1b[97m[http://${conf.HOST}:${conf.PORT}]`
                    + `\x1b[0m.\n  \x1b[93mPress \x1b[97m<Ctrl+C>`
                    + `\x1b[0m\x1b[93m to stop the server\x1b[0m\n\n`,
            );
        }
        root.info({ port: conf.PORT }, "server started");
    });
}

if (import.meta.main) {
    main();
}
