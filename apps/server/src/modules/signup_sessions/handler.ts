import type { Request, Response } from "express";
import type { RequestHandler } from "../../middlewares/validation.ts";
import type * as schema from "./schema.ts";

export const createSignupSession: RequestHandler<schema.CreateSignupSession> = (
    req,
    res,
) => {
    const { body } = res.locals.input;
    res.status(200).json({
        email: body.email,
    });
};

export const verifyOTP: RequestHandler<schema.VerifySignupSession> = (
    req,
    res,
) => {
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
