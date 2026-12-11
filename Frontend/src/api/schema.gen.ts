/**
 * Generated from the backend OpenAPI document by `npm run api:generate`. Do not edit.
 * Use the friendlier aliases in ./types.ts.
 */

export interface paths {
    "/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create an account and log in */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["RegisterRequest"];
                };
            };
            responses: {
                /** @description Account created and logged in */
                201: {
                    headers: {
                        /** @description crm_refresh_token: httpOnly refresh token, Path=/api/v1/auth */
                        "Set-Cookie"?: string;
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["AuthResult"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Conflict (`CONFLICT`) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Too many requests (`RATE_LIMITED`) */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Log in with email and password
         * @description Failed attempts are limited per IP and per account. Wrong email and wrong password return the same `INVALID_CREDENTIALS` error.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["LoginRequest"];
                };
            };
            responses: {
                /** @description Logged in */
                200: {
                    headers: {
                        /** @description crm_refresh_token: httpOnly refresh token, Path=/api/v1/auth */
                        "Set-Cookie"?: string;
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["AuthResult"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Wrong email or password (`INVALID_CREDENTIALS`) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Too many requests (`RATE_LIMITED`) */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Get a new access token
         * @description Authenticated by the `crm_refresh_token` cookie. Browser requests from origins not in CORS_ORIGINS are rejected (`FORBIDDEN`). Rotates the refresh token: the cookie is replaced and the old token stops working. Re-using an old token revokes the whole session.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description New access token and rotated refresh cookie */
                200: {
                    headers: {
                        /** @description crm_refresh_token: httpOnly refresh token, Path=/api/v1/auth */
                        "Set-Cookie"?: string;
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["AuthResult"];
                        };
                    };
                };
                /** @description No valid session (`UNAUTHORIZED`) or session expired (`SESSION_EXPIRED`): log in again */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Request from an untrusted origin (`FORBIDDEN`) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Token was just rotated by a parallel request (`REFRESH_CONFLICT`): retry once */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Too many requests (`RATE_LIMITED`) */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Log out of this session
         * @description Authenticated by the `crm_refresh_token` cookie. Browser requests from origins not in CORS_ORIGINS are rejected (`FORBIDDEN`). Always succeeds and clears the cookie.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Logged out */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Request from an untrusted origin (`FORBIDDEN`) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/logout-all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Log out of every session on every device */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description All sessions revoked */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The logged-in user */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Current user */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["User"];
                        };
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Update the user's name, business name or time zone
         * @description Send only the fields to change. The time zone must be an IANA name (`Europe/London`); it sets how dates are shown and the dashboard's day boundaries. Email can't be changed here.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["UpdateProfileRequest"];
                };
            };
            responses: {
                /** @description Updated user */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["User"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Too many requests (`RATE_LIMITED`) */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        trace?: never;
    };
    "/auth/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Change the password
         * @description Requires the current password. The new one must meet the password policy and differ from the current one. Signs out the user's other sessions; this one stays signed in. A wrong current password is a `400 VALIDATION_ERROR` on `body.currentPassword` (not a 401, which would mean the session itself isn't valid). Failed attempts are rate-limited per account.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ChangePasswordRequest"];
                };
            };
            responses: {
                /** @description Changed */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["PasswordChanged"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Too many requests (`RATE_LIMITED`) */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the user's active sessions */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Active sessions, most recently used first */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Session"][];
                        };
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/sessions/{sessionId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Log out a specific session */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Session id */
                    sessionId: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Session revoked */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/customers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List, search, filter and sort customers */
        get: {
            parameters: {
                query?: {
                    /** @description Search name, company, email and phone (case-insensitive, contains). Several words must all match, e.g. `jane doe`. */
                    q?: string | null;
                    /** @description Only these pipeline stages. Repeat the parameter or comma-separate values. */
                    status?: string;
                    /** @description Only these sources. Repeat the parameter or comma-separate values. */
                    source?: string;
                    /** @description Exact email match, e.g. to check for duplicates before saving */
                    email?: string;
                    /** @description `true` lists deleted customers (the trash) instead of active ones */
                    deleted?: string;
                    sort?: "createdAt" | "updatedAt" | "name" | "company" | "status";
                    /** @description Default: `desc` for dates, `asc` otherwise */
                    order?: "asc" | "desc";
                    page?: number;
                    pageSize?: number;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description One page of customers */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Customer"][];
                            meta: components["schemas"]["PaginationMeta"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        /**
         * Create a customer
         * @description Duplicate emails are allowed; the response includes a `DUPLICATE_EMAIL` warning when other active customers already use the email.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CreateCustomerRequest"];
                };
            };
            responses: {
                /** @description Created */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Customer"];
                            warnings: components["schemas"]["DuplicateEmailWarning"][];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/customers/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a customer */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The customer */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Customer"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        /**
         * Move a customer to the trash (soft delete)
         * @description Restorable with `POST /customers/{id}/restore`. History is kept.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        /**
         * Update a customer
         * @description Send only the fields to change; `null` (or `""`) clears an optional field. Warns about duplicate emails when the email is set.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["UpdateCustomerRequest"];
                };
            };
            responses: {
                /** @description Updated */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Customer"];
                            warnings: components["schemas"]["DuplicateEmailWarning"][];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        trace?: never;
    };
    "/customers/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Restore a customer from the trash */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Restored */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Customer"];
                            warnings: components["schemas"]["DuplicateEmailWarning"][];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not in the trash (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contact-history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Activity feed: interactions across all the user's customers
         * @description Ordered by `contactDate` (when the interaction happened). Paged with a cursor: pass `meta.nextCursor` as `cursor` to get the next page while `meta.hasMore` is true. Interactions with customers in the trash are excluded.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only these interaction types. Repeat the parameter or comma-separate values. */
                    type?: string;
                    /** @description Only interactions at or after this time */
                    from?: string;
                    /** @description Only interactions before this time */
                    to?: string;
                    /** @description `desc` = newest first (default), `asc` = oldest first */
                    order?: "desc" | "asc";
                    limit?: number;
                    /** @description Opaque `nextCursor` from the previous page. Use it with the same filters and order. */
                    cursor?: string;
                    /** @description Only this customer */
                    customerId?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description One page of interactions */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["ContactHistoryEntry"][];
                            meta: components["schemas"]["CursorMeta"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/customers/{customerId}/contact-history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A customer's interaction timeline
         * @description Ordered by `contactDate` (when the interaction happened). Paged with a cursor: pass `meta.nextCursor` as `cursor` to get the next page while `meta.hasMore` is true.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only these interaction types. Repeat the parameter or comma-separate values. */
                    type?: string;
                    /** @description Only interactions at or after this time */
                    from?: string;
                    /** @description Only interactions before this time */
                    to?: string;
                    /** @description `desc` = newest first (default), `asc` = oldest first */
                    order?: "desc" | "asc";
                    limit?: number;
                    /** @description Opaque `nextCursor` from the previous page. Use it with the same filters and order. */
                    cursor?: string;
                };
                header?: never;
                path: {
                    /** @description Customer id */
                    customerId: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description One page of interactions */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["ContactHistoryEntry"][];
                            meta: components["schemas"]["CursorMeta"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Customer not found (or in the trash) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        /** Record an interaction with a customer */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Customer id */
                    customerId: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CreateContactHistoryRequest"];
                };
            };
            responses: {
                /** @description Recorded */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["ContactHistoryEntry"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Customer not found (or in the trash) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contact-history/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get an interaction */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The interaction */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["ContactHistoryEntry"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        /** Delete an interaction (soft delete) */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        /**
         * Update an interaction
         * @description Send only the fields to change; `null` (or `""`) clears the outcome.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["UpdateContactHistoryRequest"];
                };
            };
            responses: {
                /** @description Updated */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["ContactHistoryEntry"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        trace?: never;
    };
    "/customers/{customerId}/notes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A customer's notes
         * @description Newest first. Paged with a cursor: pass `meta.nextCursor` as `cursor` to get the next page while `meta.hasMore` is true.
         */
        get: {
            parameters: {
                query?: {
                    limit?: number;
                    /** @description Opaque `nextCursor` from the previous page. Use it with the same filters and order. */
                    cursor?: string;
                };
                header?: never;
                path: {
                    /** @description Customer id */
                    customerId: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description One page of notes */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Note"][];
                            meta: components["schemas"]["CursorMeta"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Customer not found (or in the trash) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        /** Add a note to a customer */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Customer id */
                    customerId: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CreateNoteRequest"];
                };
            };
            responses: {
                /** @description Added */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Note"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Customer not found (or in the trash) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notes/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a note */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The note */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Note"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        /** Delete a note (soft delete) */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        /**
         * Edit a note's content
         * @description Sets `editedAt`. Sending the same content again changes nothing and leaves the note unedited.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["UpdateNoteRequest"];
                };
            };
            responses: {
                /** @description Updated */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Note"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        trace?: never;
    };
    "/reminders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List reminders
         * @description Across all the user's customers, or one with `customerId`. Reminders of customers in the trash are excluded. "Today" uses the account time zone. Paged with a cursor: pass `meta.nextCursor` as `cursor` (same `view`) while `meta.hasMore` is true.
         */
        get: {
            parameters: {
                query?: {
                    /** @description `open` (default): not completed, soonest first. `overdue`: open and past due. `today`: open and due later today. `upcoming`: open and due after today. `completed`: most recently due first. `all`: everything, soonest first. */
                    view?: "open" | "overdue" | "today" | "upcoming" | "completed" | "all";
                    /** @description Only this customer */
                    customerId?: string;
                    limit?: number;
                    /** @description Opaque `nextCursor` from the previous page. Use it with the same filters and order. */
                    cursor?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description One page of reminders */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Reminder"][];
                            meta: components["schemas"]["CursorMeta"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Customer not found (or in the trash) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reminders/counts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** How many reminders are overdue, due today, upcoming and completed */
        get: {
            parameters: {
                query?: {
                    /** @description Only this customer */
                    customerId?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Counts per view */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["ReminderCounts"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Customer not found (or in the trash) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/customers/{customerId}/reminders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add a follow-up reminder to a customer */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Customer id */
                    customerId: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CreateReminderRequest"];
                };
            };
            responses: {
                /** @description Added */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Reminder"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Customer not found (or in the trash) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reminders/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a reminder */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The reminder */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Reminder"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        /** Delete a reminder (soft delete) */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        /**
         * Update a reminder: title, due date, or complete / reopen it
         * @description Send only the fields to change.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Resource id */
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["UpdateReminderRequest"];
                };
            };
            responses: {
                /** @description Updated */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["Reminder"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Not found, or owned by another user (`NOT_FOUND`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        trace?: never;
    };
    "/dashboard/customers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Customer statistics
         * @description Totals and win rate, new customers this period vs the previous one (and over time), and breakdowns by pipeline status and source. Only the logged-in user's data. Customers in the trash and deleted interactions are excluded.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Reporting period, in the user's time zone: `7d`/`30d` (daily buckets), `12w` (weekly, weeks start Monday), `12m` (monthly). Each includes the current day/week/month so far. */
                    period?: "7d" | "30d" | "12w" | "12m";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Statistics */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["CustomerStats"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/dashboard/contact-history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Contact history analytics
         * @description Interactions this period vs the previous one (and over time), breakdown by type, most-contacted customers, and open-pipeline customers that need a follow-up. Only the logged-in user's data. Customers in the trash and deleted interactions are excluded.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Reporting period, in the user's time zone: `7d`/`30d` (daily buckets), `12w` (weekly, weeks start Monday), `12m` (monthly). Each includes the current day/week/month so far. */
                    period?: "7d" | "30d" | "12w" | "12m";
                    /** @description A customer "needs follow-up" after this many days without contact */
                    staleAfterDays?: number;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Analytics */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["ContactStats"];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/dashboard/activity": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Recent activity
         * @description Interactions and newly added customers, newest first. Only the logged-in user's data. Customers in the trash and deleted interactions are excluded.
         */
        get: {
            parameters: {
                query?: {
                    limit?: number;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Recent activity */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: components["schemas"]["ActivityItem"][];
                        };
                    };
                };
                /** @description Invalid request (`VALIDATION_ERROR`) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
                /** @description Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Liveness: the API process is running */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Alive */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: {
                                /** @constant */
                                status: "ok";
                            };
                        };
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/health/ready": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Readiness: the API can reach its database */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Ready */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            data: {
                                /** @constant */
                                status: "ok";
                                /** @constant */
                                database: "up";
                            };
                        };
                    };
                };
                /** @description Database unavailable (`SERVICE_UNAVAILABLE`) */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ErrorResponse"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        RegisterRequest: {
            /** @example Jane Doe */
            name: string;
            /** @example Doe Consulting */
            businessName: string;
            /** @example jane@example.com */
            email: string;
            /** @example correct horse battery staple */
            password: string;
            /** @example Europe/London */
            timezone?: string;
        };
        LoginRequest: {
            /** @example jane@example.com */
            email: string;
            password: string;
        };
        UpdateProfileRequest: {
            /** @example Jane Doe */
            name?: string;
            /** @example Doe Consulting */
            businessName?: string;
            /** @example Europe/London */
            timezone?: string;
        };
        ChangePasswordRequest: {
            currentPassword: string;
            /** @example correct horse battery staple */
            newPassword: string;
        };
        CreateCustomerRequest: {
            /** @example Jane */
            firstName: string;
            /** @example Doe */
            lastName: string;
            email?: string | null;
            /** @example +44 7700 900123 */
            phone?: string | null;
            /** @example Doe Plumbing Ltd */
            company?: string | null;
            /**
             * @description Pipeline stage
             * @default NEW_LEAD
             * @enum {string}
             */
            status?: "NEW_LEAD" | "CONTACTED" | "INTERESTED" | "PROPOSAL_SENT" | "WON" | "LOST";
            /**
             * @description How the customer found you
             * @default OTHER
             * @enum {string}
             */
            source?: "WEBSITE" | "REFERRAL" | "INSTAGRAM" | "EMAIL" | "PHONE" | "WALK_IN" | "OTHER";
        };
        UpdateCustomerRequest: {
            /** @example Jane */
            firstName?: string;
            /** @example Doe */
            lastName?: string;
            email?: string | null;
            /** @example +44 7700 900123 */
            phone?: string | null;
            /** @example Doe Plumbing Ltd */
            company?: string | null;
            /**
             * @description Pipeline stage
             * @enum {string}
             */
            status?: "NEW_LEAD" | "CONTACTED" | "INTERESTED" | "PROPOSAL_SENT" | "WON" | "LOST";
            /**
             * @description How the customer found you
             * @enum {string}
             */
            source?: "WEBSITE" | "REFERRAL" | "INSTAGRAM" | "EMAIL" | "PHONE" | "WALK_IN" | "OTHER";
        };
        CreateContactHistoryRequest: {
            /**
             * @description Kind of interaction
             * @enum {string}
             */
            type: "CALL" | "EMAIL" | "MEETING" | "MESSAGE" | "OTHER";
            /** @example Discussed the website redesign; they want a quote by Friday */
            summary: string;
            /** @example Sending proposal */
            outcome?: string | null;
            /**
             * Format: date-time
             * @description When it happened. Defaults to now.
             * @example 2026-12-10T14:30:00Z
             */
            contactDate?: string;
        };
        UpdateContactHistoryRequest: {
            /**
             * @description Kind of interaction
             * @enum {string}
             */
            type?: "CALL" | "EMAIL" | "MEETING" | "MESSAGE" | "OTHER";
            /** @example Discussed the website redesign; they want a quote by Friday */
            summary?: string;
            /** @example Sending proposal */
            outcome?: string | null;
            /**
             * Format: date-time
             * @example 2026-12-10T14:30:00Z
             */
            contactDate?: string;
        };
        CreateNoteRequest: {
            /**
             * @description The note, up to 10000 characters. Line breaks are kept.
             * @example Prefers calls after 2pm.
             *     Decision maker: Sarah (finance).
             */
            content: string;
        };
        UpdateNoteRequest: {
            /**
             * @description The note, up to 10000 characters. Line breaks are kept.
             * @example Prefers calls after 2pm.
             *     Decision maker: Sarah (finance).
             */
            content: string;
        };
        CreateReminderRequest: {
            /** @example Call back about the spring order */
            title: string;
            /**
             * Format: date-time
             * @example 2026-12-14T09:00:00Z
             */
            dueDate: string;
        };
        UpdateReminderRequest: {
            /** @example Call back about the spring order */
            title?: string;
            /**
             * Format: date-time
             * @example 2026-12-14T09:00:00Z
             */
            dueDate?: string;
            /** @description `true` completes, `false` reopens */
            completed?: boolean;
        };
        /** @description The refresh token is never in the body: it is set as an httpOnly cookie scoped to /api/v1/auth. */
        AuthResult: {
            user: components["schemas"]["User"];
            /** @description Send as `Authorization: Bearer <token>` */
            accessToken: string;
            /** Format: date-time */
            accessTokenExpiresAt: string;
        };
        User: {
            /** Format: uuid */
            id: string;
            name: string;
            businessName: string;
            /** Format: email */
            email: string;
            timezone: string;
            /** Format: date-time */
            createdAt: string;
        };
        ErrorResponse: {
            error: {
                /** @example VALIDATION_ERROR */
                code: string;
                message: string;
                details?: {
                    path: string;
                    message: string;
                }[];
                requestId: string;
            };
        };
        PasswordChanged: {
            /** @description How many of the user's other sessions were signed out */
            otherSessionsSignedOut: number;
        };
        Session: {
            /** Format: uuid */
            id: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            lastUsedAt: string;
            /**
             * Format: date-time
             * @description Absolute expiry of the session
             */
            expiresAt: string;
            userAgent: string | null;
            ipAddress: string | null;
            /** @description True for the session making this request */
            current: boolean;
        };
        Customer: {
            /** Format: uuid */
            id: string;
            firstName: string;
            lastName: string;
            email: string | null;
            phone: string | null;
            company: string | null;
            /**
             * @description Pipeline stage
             * @enum {string}
             */
            status: "NEW_LEAD" | "CONTACTED" | "INTERESTED" | "PROPOSAL_SENT" | "WON" | "LOST";
            /**
             * @description How the customer found you
             * @enum {string}
             */
            source: "WEBSITE" | "REFERRAL" | "INSTAGRAM" | "EMAIL" | "PHONE" | "WALK_IN" | "OTHER";
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** @description Set when in the trash */
            deletedAt: string | null;
        };
        PaginationMeta: {
            page: number;
            pageSize: number;
            total: number;
            totalPages: number;
        };
        /** @description Saved anyway: other active customers already use this email */
        DuplicateEmailWarning: {
            /** @constant */
            code: "DUPLICATE_EMAIL";
            message: string;
            details: {
                /** Format: email */
                email: string;
                customers: {
                    /** Format: uuid */
                    id: string;
                    firstName: string;
                    lastName: string;
                }[];
            };
        };
        ContactHistoryEntry: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            customerId: string;
            /**
             * @description Kind of interaction
             * @enum {string}
             */
            type: "CALL" | "EMAIL" | "MEETING" | "MESSAGE" | "OTHER";
            summary: string;
            outcome: string | null;
            /** Format: date-time */
            contactDate: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** @description Who the interaction was with (for activity feeds) */
            customer: {
                /** Format: uuid */
                id: string;
                firstName: string;
                lastName: string;
                company: string | null;
            };
        };
        CursorMeta: {
            limit: number;
            hasMore: boolean;
            /** @description Pass as `cursor` for the next page */
            nextCursor: string | null;
        };
        Note: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            customerId: string;
            content: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** @description When the content was last changed; `null` if never edited */
            editedAt: string | null;
        };
        Reminder: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            customerId: string;
            title: string;
            /** Format: date-time */
            dueDate: string;
            completed: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** @description Who the reminder is about (for lists across customers) */
            customer: {
                /** Format: uuid */
                id: string;
                firstName: string;
                lastName: string;
                company: string | null;
            };
        };
        ReminderCounts: {
            overdue: number;
            today: number;
            upcoming: number;
            /** @description overdue + today + upcoming */
            open: number;
            completed: number;
        };
        CustomerStats: {
            period: components["schemas"]["DashboardPeriod"];
            totals: {
                customers: number;
                /** @description Not yet won or lost */
                openPipeline: number;
                won: number;
                lost: number;
                /** @description won / (won + lost) (0-1, 3 decimals; null if undefined) */
                winRate: number | null;
            };
            newCustomers: components["schemas"]["PeriodComparison"];
            newCustomersOverTime: components["schemas"]["TimeSeries"];
            byStatus: {
                /** @enum {string} */
                status: "NEW_LEAD" | "CONTACTED" | "INTERESTED" | "PROPOSAL_SENT" | "WON" | "LOST";
                count: number;
                share: number;
            }[];
            bySource: {
                /** @enum {string} */
                source: "WEBSITE" | "REFERRAL" | "INSTAGRAM" | "EMAIL" | "PHONE" | "WALK_IN" | "OTHER";
                count: number;
                share: number;
            }[];
        };
        DashboardPeriod: {
            /** @enum {string} */
            key: "7d" | "30d" | "12w" | "12m";
            /** @enum {string} */
            granularity: "day" | "week" | "month";
            timezone: string;
            /** Format: date-time */
            from: string;
            /** Format: date-time */
            to: string;
            /** Format: date-time */
            previousFrom: string;
        };
        PeriodComparison: {
            current: number;
            previous: number;
            /** @description Relative change from previous to current, e.g. 0.25 = +25% (0-1, 3 decimals; null if undefined) */
            change: number | null;
        };
        /** @description One entry per bucket, oldest first; empty buckets are 0 */
        TimeSeries: {
            /** @description Start of the day/week/month (local date, YYYY-MM-DD) */
            bucket: string;
            count: number;
        }[];
        ContactStats: {
            period: components["schemas"]["DashboardPeriod"];
            interactions: components["schemas"]["PeriodComparison"];
            /** @description Distinct customers this period */
            customersContacted: number;
            averagePerContactedCustomer: number | null;
            byType: {
                /** @enum {string} */
                type: "CALL" | "EMAIL" | "MEETING" | "MESSAGE" | "OTHER";
                count: number;
                share: number;
            }[];
            overTime: components["schemas"]["TimeSeries"];
            mostContacted: {
                customer: {
                    /** Format: uuid */
                    id: string;
                    firstName: string;
                    lastName: string;
                    company: string | null;
                    /** @enum {string} */
                    status: "NEW_LEAD" | "CONTACTED" | "INTERESTED" | "PROPOSAL_SENT" | "WON" | "LOST";
                };
                interactions: number;
                /** Format: date-time */
                lastContactDate: string;
            }[];
            needsFollowUp: {
                staleAfterDays: number;
                /** @description All matching customers, not just those listed */
                count: number;
                /** @description The 5 longest without contact */
                customers: {
                    customer: {
                        /** Format: uuid */
                        id: string;
                        firstName: string;
                        lastName: string;
                        company: string | null;
                        /** @enum {string} */
                        status: "NEW_LEAD" | "CONTACTED" | "INTERESTED" | "PROPOSAL_SENT" | "WON" | "LOST";
                    };
                    /** @description null = never contacted */
                    lastContactDate: string | null;
                    /** @description Days since last contact, or since the customer was added if never contacted */
                    daysSinceContact: number;
                }[];
            };
        };
        ActivityItem: {
            /** @enum {string} */
            kind: "CONTACT_RECORDED" | "CUSTOMER_ADDED";
            /**
             * Format: date-time
             * @description When the interaction happened / the customer was added
             */
            at: string;
            customer: {
                /** Format: uuid */
                id: string;
                firstName: string;
                lastName: string;
                company: string | null;
                /** @enum {string} */
                status: "NEW_LEAD" | "CONTACTED" | "INTERESTED" | "PROPOSAL_SENT" | "WON" | "LOST";
            };
            contact: {
                /** Format: uuid */
                id: string;
                /** @enum {string} */
                type: "CALL" | "EMAIL" | "MEETING" | "MESSAGE" | "OTHER";
                summary: string;
                outcome: string | null;
            } | null;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;
