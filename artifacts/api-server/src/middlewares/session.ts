import { Request, Response, NextFunction } from "express";
import { validateSession } from "../lib/auth.js";
import type { User } from "@workspace/db";

declare global {
  namespace Express {
    interface Request {
      user?: User;
      sessionId?: string;
    }
  }
}

export async function sessionMiddleware(req: Request, res: Response, next: NextFunction) {
  const sessionId = req.cookies?.["session_id"];

  if (!sessionId) {
    return next();
  }

  try {
    const user = await validateSession(sessionId);
    if (user) {
      req.user = user;
      req.sessionId = sessionId;
    }
  } catch (err) {
    req.log.warn({ err }, "Session validation error");
  }

  return next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: "unauthorized", message: "Authentication required" });
  }
  return next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "unauthorized", message: "Authentication required" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "forbidden", message: "Insufficient permissions" });
    }
    return next();
  };
}
