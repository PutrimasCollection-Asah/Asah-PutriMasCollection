export interface ErrorDetail {
    readonly message: string;
}

export interface ErrorResponseContext {
    readonly requestId: unknown;
    readonly instance: string;
}

export interface ClientErrorResponse {
    readonly status: number;
    readonly code: string;
    readonly request_id: unknown;
    readonly instance: string;
    readonly errors: ErrorDetail[];
}

export abstract class ErrorWithoutStackTrace extends Error {
    constructor(message: string, options?: ErrorOptions) {
        /**
         * Do not collect stack frames. These errors are expected.
         * @see https://v8.dev/docs/stack-trace-api
         */
        const prevLimit = Error.stackTraceLimit;
        Error.stackTraceLimit = 0;
        super(message, options);
        Error.stackTraceLimit = prevLimit;
    }
}

export abstract class ClientError<C extends string = string> extends ErrorWithoutStackTrace {
    readonly code: C;
    readonly statusCode: number;

    constructor(code: C, statusCode: number, message: string, options?: ErrorOptions) {
        super(message, options);
        this.statusCode = statusCode;
        this.code = code;
    }

    /** Structured error entries returned in the JSON response `errors` array. */
    details(): ErrorDetail[] {
        return [{ message: this.message }];
    }

    /** Optional HTTP response headers (e.g. `Retry-After`, `WWW-Authenticate`). */
    headers(): Record<string, string> | undefined {
        return undefined;
    }

    /** Build the JSON response payload sent to the client. */
    resp(ctx: ErrorResponseContext): ClientErrorResponse {
        return {
            status: this.statusCode,
            code: this.code,
            request_id: ctx.requestId,
            instance: ctx.instance,
            errors: this.details(),
        };
    }
}

export type ClientErrorClass<C extends string = string> = new (
    message?: string,
    options?: ErrorOptions,
) => ClientError<C>;

/**
 * {@linkcode createClientError} create a `ClientError` subclass, error without stack trace
 * and attached with error-handler response properties
 */
export function createClientError<const C extends string>(
    code: C,
    statusCode: number,
    content: string,
): ClientErrorClass<C> {
    return class extends ClientError<C> {
        constructor(message = content, options?: ErrorOptions) {
            super(code, statusCode, message, options);
        }
    };
}

/** Error klien umum yang dipakai modul akun, produk, dan rekomendasi. */
export const BadRequest = createClientError("BAD_REQUEST", 400, "Bad Request");
export const Unauthorized = createClientError("UNAUTHORIZED", 401, "Unauthorized");
export const Forbidden = createClientError("FORBIDDEN", 403, "Forbidden");
export const NotFound = createClientError("NOT_FOUND", 404, "Not Found");
export const Conflict = createClientError("CONFLICT", 409, "Conflict");
export const Gone = createClientError("GONE", 410, "Gone");
export const UnsupportedMediaType = createClientError(
    "UNSUPPORTED_MEDIA_TYPE",
    415,
    "Unsupported Media Type",
);
export const Unprocessable = createClientError("UNPROCESSABLE", 422, "Unprocessable");
