import type { NextFunction, Request, Response } from "express";
import { getSession, getUserById } from "./database";
import type { Role, User } from "./types";

// Tells TypeScript about the `user` that authenticateUser adds to the request
declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const startedAt = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - startedAt;
    console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${duration} ms)`);
  });
  next();
}

export function getBearerToken(req: Request): string {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");
  return scheme === "Bearer" && token ? token : "";
}

export async function authenticateUser(req: Request, res: Response, next: NextFunction) {
  try {
    const session = await getSession(getBearerToken(req));
    const user = session && (await getUserById(session.userId));
    if (!session || !user) {
      res.status(401).json({ error: "Please sign in to continue." });
      return;
    }
    req.user = { ...user, role: session.role };
    next();
  } catch (error) {
    next(error);
  }
}

// For handlers that run after authenticateUser
export function getSignedInUser(req: Request): User {
  if (!req.user) throw new Error("authenticateUser must run before this handler");
  return req.user;
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes(getSignedInUser(req).role)) {
      res.status(403).json({ error: `Only ${roles.join(" and ")} accounts can do this.` });
      return;
    }
    next();
  };
}

export function validateId(req: Request, res: Response, next: NextFunction) {
  const id = String(req.params.id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id))) {
    res.status(400).json({ error: "The id in the address must be a number." });
    return;
  }
  next();
}

export function notFound(req: Request, res: Response) {
  res.status(404).json({ error: `Nothing found at ${req.method} ${req.path}.` });
}

// Express passes request problems (like broken JSON) as errors with a 4xx status
function getClientErrorStatus(error: unknown): number | null {
  if (!(error instanceof Error) || !("status" in error)) return null;
  const status = Number(error.status);
  return status >= 400 && status < 500 ? status : null;
}

// Express recognises an error handler by its 4 parameters, so `_next` must stay
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  const clientErrorStatus = getClientErrorStatus(error);
  if (clientErrorStatus !== null) {
    res.status(clientErrorStatus).json({ error: "The request could not be read. Check the address and that the body is valid JSON." });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server. Please try again." });
}
