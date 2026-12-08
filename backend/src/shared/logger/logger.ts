import pino from "pino";

export type Logger = pino.Logger;

function timestamp() {
    const intl = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        fractionalSecondDigits: 3,
    });

    // Instantiate intl once
    return () => {
        const formatted = intl.format(new Date()).replace(" ", "T").replace(",", ".");
        return `,"time":"${formatted}+07:00"`;
    };
}

export function createLogger(level: pino.Level = "info", dest?: pino.DestinationStream): Logger {
    return pino(
        {
            level,
            base: null,
            timestamp: timestamp(),
            formatters: { level: (label) => ({ level: label }) }, // "info" instead of 30
            redact: {
                paths: [
                    "req.headers.authorization",
                    "req.headers.cookie",
                    "*.password",
                    "*.token",
                    "*.otp",
                ],
                censor: "[REDACTED]",
            },
        },
        dest,
    );
}
