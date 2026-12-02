// biome-ignore-all format: custom alignment

class ClientError extends Error {
    readonly code: string;
    readonly statusCode: number;

    constructor(code: string, statusCode: number, message: string, options?: ErrorOptions) {
        /**
         * Do not collect stack frames. These errors are expected.
         * @see https://v8.dev/docs/stack-trace-api
         */
        const prevLimit = Error.stackTraceLimit;
        Error.stackTraceLimit = 0;
        super(message, options);
        Error.stackTraceLimit = prevLimit;

        this.code = code;
        this.statusCode = statusCode;
        Object.defineProperty(this, "name", { value: code });
    }

    details(): Pick<Error, "message">[] {
        return [{ message: this.message }];
    }
}

type Constructor<T> = new (message?: string, options?: ErrorOptions) => T;

export function E(code: string, statusCode: number, message: string): Constructor<ClientError> {
    return class extends ClientError {
        constructor(msg = message, options?: ErrorOptions) {
            super(code, statusCode, msg, options);
        }
    };
}

/**
 * Determine if {@linkcode err} matches `ClientError` type 
 */
export function isClientError(err: unknown): err is ClientError {
    return err instanceof ClientError;
}

export const BadRequest           = E("BAD_REQUEST", 400, "Bad Request");
export const Unauthorized         = E("UNAUTHORIZED", 401, "Unauthorized");
export const Forbidden            = E("FORBIDDEN", 403, "Forbidden");
export const NotFound             = E("NOT_FOUND", 404, "Not Found");
export const Conflict             = E("CONFLICT", 409, "Conflict");
export const Gone                 = E("GONE", 410, "Gone");
export const UnsupportedMediaType = E("UNSUPPORTED_MEDIA_TYPE", 415, "Unsupported Media Type");
export const Unprocessable        = E("UNPROCESSABLE", 422, "Unprocessable");
export const TooManyRequests      = E("TOO_MANY_REQUESTS", 429, "Too Many Requests");