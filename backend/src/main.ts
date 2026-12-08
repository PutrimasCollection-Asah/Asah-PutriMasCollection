import { createServer } from "./server.ts";
import { createConfig } from "./shared/config/config.ts";
import { createDatabase } from "./shared/database/client.ts";
import { createLogger } from "./shared/logger/logger.ts";

function main() {
    const conf = createConfig();
    const root = createLogger(conf.LOG_LEVEL);
    const db = createDatabase(conf.DB_APP_URL, root);

    const app = createServer(conf, root, db);
    const server = app.listen(conf.PORT, conf.HOST, () => {
        if (process.stdout.isTTY) {
            process.stdout.write(
                `  \x1b[93mServer running on \x1b[97m[http://${conf.HOST}:${conf.PORT}]`
                    + `\x1b[0m.\n  \x1b[93mPress \x1b[97m<Ctrl+C>`
                    + `\x1b[0m\x1b[93m to stop the server\x1b[0m\n\n`,
            );
        }
        root.info({ host: conf.HOST, port: conf.PORT }, "server started");
    });

    server.on("error", (err) => {
        root.fatal({ err }, "http server failed");
        process.exit(1);
    });
}

if (import.meta.main) {
    main();
}
