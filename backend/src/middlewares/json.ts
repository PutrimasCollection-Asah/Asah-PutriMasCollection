// biome-ignore-all format: custom alignment
import express, {
    type NextFunction,
    type Request,
    type Response,
} from "express";
import {
    type ClientErrorClass,
    createClientError,
} from "../shared/errors/error.ts";

const BadRequestError = createClientError("BAD_REQUEST", 400, "Bad Request");

const bodyParserErrors = new Map<string, ClientErrorClass<string>>([
    ["entity.parse.failed",          createClientError("BODY_PARSER_ENTITY_PARSE_FAILED", 400, "Entity Parse Failed")],
    ["entity.verify.failed",         createClientError("BODY_PARSER_ENTITY_VERIFY_FAILED", 403, "Entity Verify Failed")],
    ["entity.too.large",             createClientError("BODY_PARSER_ENTITY_TOO_LARGE", 413, "Entity Too Large")],
    ["request.aborted",              createClientError("BODY_PARSER_REQUEST_ABORTED", 400, "Request Aborted")],
    ["request.size.invalid",         createClientError("BODY_PARSER_REQUEST_SIZE_INVALID", 400, "Request Size Invalid")],
    ["encoding.unsupported",         createClientError("BODY_PARSER_ENCODING_UNSUPPORTED", 415, "Unsupported Content Encoding")],
    ["charset.unsupported",          createClientError("BODY_PARSER_CHARSET_UNSUPPORTED", 415, "Unsupported Charset")],
    ["parameters.too.many",          createClientError("BODY_PARSER_PARAMETERS_TOO_MANY", 413, "Too Many Parameters")],
    ["querystring.parse.rangeError", createClientError("BODY_PARSER_DEPTH_EXCEEDED", 400, "Depth Exceeded")],
]);

export function json(options?: Parameters<typeof express.json>[0]) {
    const parse = express.json(options);

    return (req: Request, res: Response, next: NextFunction) => {
        parse(req, res, (cause?: unknown) => {
            if (!cause) return next();

            const { type, status } =
                typeof cause === "object" && cause !== null
                    ? (cause as { type?: string; status?: number })
                    : {};
            const ErrorClass =
                bodyParserErrors.get(type ?? "")
                    ?? (status === 400 ? BadRequestError : undefined);

            next(ErrorClass ? new ErrorClass(undefined, { cause }) : cause);
        });
    };
}
