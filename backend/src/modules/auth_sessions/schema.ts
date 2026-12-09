import t from "typebox";

export const login = {
    body: t.Object({
        email: t.String({ format: "email", maxLength: 254 }),
        password: t.String({ minLength: 1, maxLength: 128 }),
    }),
};

export type Login = typeof login;
