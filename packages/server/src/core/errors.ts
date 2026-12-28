/**
 * Application error hierarchy. Every error that should reach the client as a structured
 * response extends AppError; anything else is treated as an unexpected 500.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly hint?: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, hint?: string) {
    super(400, 'VALIDATION_ERROR', message, hint);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, 'NOT_FOUND', message);
  }
}

/** The caller has not presented a valid access code. */
export class AccessDeniedError extends AppError {
  constructor(message = 'Enter your access code to continue.') {
    super(401, 'ACCESS_DENIED', message);
  }
}

/** The server could not obtain, or Azure DevOps rejected, its credentials. */
export class AdoAuthError extends AppError {
  constructor(message: string, hint?: string, options?: { cause?: unknown }) {
    super(502, 'ADO_AUTH', message, hint, options);
  }
}

/** Azure DevOps answered with an error status. */
export class AdoApiError extends AppError {
  constructor(
    readonly upstreamStatus: number,
    message: string,
    readonly upstreamCode?: string,
  ) {
    super(AdoApiError.mapStatus(upstreamStatus), AdoApiError.mapCode(upstreamStatus), message);
  }

  private static mapStatus(upstream: number): number {
    return [400, 403, 404, 409, 412, 429].includes(upstream) ? upstream : 502;
  }

  private static mapCode(upstream: number): string {
    switch (upstream) {
      case 400:
        return 'ADO_BAD_REQUEST';
      case 403:
        return 'ADO_FORBIDDEN';
      case 404:
        return 'ADO_NOT_FOUND';
      case 409:
      case 412:
        return 'ADO_CONFLICT';
      case 429:
        return 'ADO_RATE_LIMITED';
      default:
        return 'ADO_ERROR';
    }
  }
}

export const toErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** The org chart could not be read from Microsoft Graph. Never about Azure DevOps credentials. */
export class DirectoryError extends AppError {
  constructor(message: string, hint?: string, status = 502, options?: { cause?: unknown }) {
    super(
      status,
      status === 404 ? 'DIRECTORY_NOT_FOUND' : 'DIRECTORY_UNAVAILABLE',
      message,
      hint,
      options,
    );
  }
}
