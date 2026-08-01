import { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { logger } from "../utils/logger";

export const errorHandler = (err: any, req: Request, res: Response, _next: NextFunction): void => {
  const status = err.statusCode || err.status || 500;
  const isServerError = status >= 500;

  logger.error(isServerError ? "UNHANDLED_ERROR" : "REQUEST_ERROR", {
    status,
    method: req.method,
    path: req.path,
    requestId: req.headers["x-request-id"] || null,
    errorName: err.name || null,
    ...(env.NODE_ENV === "development" && {
      message: err.message || null,
      stack: err.stack,
    }),
  });

  const clientMessage = isServerError
    ? "Internal Server Error"
    : err.message || "Bad Request";

  res.status(status).json({
    error: clientMessage,
    ...(env.NODE_ENV === "development" && { stack: err.stack }),
  });
};
