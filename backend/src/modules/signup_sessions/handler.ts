import type { Request, Response } from "express";
import type { ValidatedHandler as Handler } from "../../middlewares/validation.ts";
import type * as schema from "./schema.ts";

export const createSignupSession: Handler<schema.CreateSignupSession> = (req, res) => {
    const { body } = res.locals.input;
    res.status(200).json({
        email: body.email,
    });
};

export const verifyOTP: Handler<schema.VerifySignupSession> = (req, res) => {
    const { body } = res.locals.input;
    res.status(200).json({
        email: body.code,
    });
    return;
};

export const resendOTP = (req: Request, res: Response) => {
    res.status(204).end();
    return;
};

export const cancelSignupSession = (req: Request, res: Response) => {};
