import { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { captureException } from "../utils/sentry";

interface AppError extends Error {
  statusCode?: number;
  status?: number;
}

export const errorHandler = (err: AppError, req: Request, res: Response, _next: NextFunction): void => {
  const status = err.statusCode || err.status || 500;
  const isServerError = status >= 500;

  const errorContext = {
    status,
    method: req.method,
    path: req.path.replace(/(\/api\/v1\/admin\/invitations\/)[^/?]+/gi, "$1[REDACTED]"),
    requestId: req.requestId || null,
    errorName: err.name || null,
    tenantId: req.tenant?.id || null,
    actorId: req.user?.id || null,
    ...(env.NODE_ENV === "development" && {
      message: err.message || null,
      stack: err.stack,
    }),
  };

  logger.error(isServerError ? "UNHANDLED_ERROR" : "REQUEST_ERROR", errorContext);

  if (isServerError) {
    captureException(err, errorContext);
  }

  const clientMessage = isServerError
    ? "Internal Server Error"
    : err.message || "Bad Request";

  res.status(status).json({
    error: clientMessage,
    requestId: req.requestId || null,
  });
};
