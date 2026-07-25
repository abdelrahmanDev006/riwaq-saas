import { Request, Response, NextFunction } from "express";
import { env } from "../config/env";

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction): void => {
  console.error(err);
  const status = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  
  res.status(status).json({
    error: message,
    ...(env.NODE_ENV === "development" && { stack: err.stack }),
  });
};
