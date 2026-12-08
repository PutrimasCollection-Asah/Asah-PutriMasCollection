import crypto from "node:crypto";
import type { Request, Response } from "express";
import type { Logger } from "pino";
import type { Options } from "pino-http";
import { pinoHttp } from "pino-http";

type HttpOptions = Options<Request, Response>;

export function genReqId(req: Request, res: Response) {
    const VALID_ID_REGEX = /^[\w.-]{1,64}$/;

    // Intercept the incoming x-request-id if it is present in the headers
    // otherwise, generate and attach one.
    const incoming = req.headers["x-request-id"];
    const id =
        typeof incoming === "string" && VALID_ID_REGEX.test(incoming)
            ? incoming
            : crypto.randomUUID();
    res.setHeader("x-request-id", id);
    return id;
}

export function customProps(req: Request, _res: Response) {
    return { req_id: req.id };
}

export function customSuccessObject(req: Request, res: Response) {
    const errors = res.locals?.errors;
    return {
        method: req.method,
        url: req.url,
        ua: req.headers?.["user-agent"]?.slice(0, 200),
        ip: req.ip,

        // Handle cases where a request was aborted by the client but logger still logs
        // the malformed status code.
        ...(!res.writableFinished ? { aborted: true } : { status: res.statusCode }),

        ...(errors ? { errors } : {}),
    };
}

export function customSuccessMessage(_req: Request, res: Response) {
    if (!res.writableFinished) return "request aborted";
    if (res.statusCode >= 400) return "request rejected";
    return "request completed";
}

export function customErrorObject(req: Request, res: Response, err: Error) {
    return {
        method: req.method,
        url: req.url,
        ua: req.headers?.["user-agent"]?.slice(0, 200),
        ip: req.ip,
        status: res.writableFinished ? res.statusCode : undefined,
        err,
    };
}

function customLogLevel(_req: Request, res: Response, err?: Error) {
    if (err || res.statusCode >= 500) {
        return "error";
    }

    // Warn on aborted or dropped requests, since some client cancellations
    // might provide legitimate info.
    if (!res.writableFinished) {
        return "warn";
    }

    return "info";
}

export function requestLogger(parent: Logger, options: HttpOptions = {}) {
    const { serializers, ...rest } = options;
    return pinoHttp({
        logger: parent,
        serializers: {
            req: () => undefined,
            res: () => undefined,
            ...serializers,
        },
        genReqId,
        customSuccessObject,
        customProps,
        customErrorObject,
        customLogLevel,
        customSuccessMessage,
        ...rest,
    });
}
