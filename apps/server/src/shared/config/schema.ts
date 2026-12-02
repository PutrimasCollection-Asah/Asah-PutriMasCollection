import t from "typebox";

export const env = {
    DB_APP_URL: t.String({ format: "url", pattern: "^postgres(ql)?://" }),
    DB_MIGRATOR_URL: t.String({ format: "url", pattern: "^postgres(ql)?://" }),
    HOST: t.String({ format: "hostname" }),
    PORT: t.Integer({ minimum: 1, maximum: 65535 }),
    NODE_ENV: t.Enum(["development", "production", "test"]),
};
