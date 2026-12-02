import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Response } from "express";
import type { Logger } from "pino";
import type { Options } from "pino-http";
import { pinoHttp } from "pino-http";

type HttpOptions = Options<IncomingMessage, ServerResponse>;

export function genReqId(req: IncomingMessage, res: ServerResponse) {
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

export function customProps(req: IncomingMessage, _res: ServerResponse) {
    return { req_id: req.id };
}

export function customSuccessObject(req: IncomingMessage, res: ServerResponse) {
    const errors = (res as Response).locals?.errors;
    return {
        method: req.method,
        url: req.url,

        // Handle cases where a request was aborted by the client but logger still logs
        // the malformed status code.
        ...(!res.writableFinished
            ? { aborted: true }
            : { status: res.statusCode }),

        ...(errors ? { errors } : {}),
    };
}

export function customSuccessMessage(
    _req: IncomingMessage,
    res: ServerResponse,
) {
    if (!res.writableFinished) return "request aborted";
    if (res.statusCode >= 400) return "request rejected";
    return "request completed";
}

export function customErrorObject(
    req: IncomingMessage,
    res: ServerResponse,
    err: Error,
) {
    return {
        method: req.method,
        url: req.url,
        status: res.writableFinished ? res.statusCode : undefined,
        err,
    };
}

function customLogLevel(
    _req: IncomingMessage,
    res: ServerResponse,
    err?: Error,
) {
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
    return pinoHttp({
        logger: parent,
        serializers: {
            req: () => undefined,
            res: () => undefined,
        },
        genReqId,
        customSuccessObject,
        customProps,
        customErrorObject,
        customLogLevel,
        customSuccessMessage,
        ...options,
    });
}
