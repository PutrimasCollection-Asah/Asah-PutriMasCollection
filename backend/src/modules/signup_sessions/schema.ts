import t from "typebox";

export const createSignupSession = {
    body: t.Object({
        email: t.String({ format: "email" }),
    }),
};

export const verifySignupSession = {
    body: t.Object({
        code: t.String({ pattern: "^\\d{8}$" }),
    }),
};

export type CreateSignupSession = typeof createSignupSession;
export type VerifySignupSession = typeof verifySignupSession;
