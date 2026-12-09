import t from "typebox";

export const signUp = {
    body: t.Object({
        name: t.String({ minLength: 2, maxLength: 60 }),
        email: t.String({ format: "email", maxLength: 254 }),
        password: t.String({ minLength: 8, maxLength: 128 }),
    }),
};

export type SignUp = typeof signUp;
