import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import type { Request, Response, NextFunction } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { attachDatabasePool } from "@vercel/functions";

export const env = (key: string, fallback?: string) => {
  const value = process.env[key] || fallback;
  if (!value) throw new Error(`Missing environment variable: ${key}`);
  return value;
};

const client = new MongoClient(env("MONGODB_URI"));
attachDatabasePool(client);
export const db = client.db(env("DB_NAME", "bloodDonation"));

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const oid = (id: unknown) => {
  if (typeof id !== "string" || !ObjectId.isValid(id)) throw new HttpError(400, "Invalid id");
  return new ObjectId(id);
};
export const text = (value: unknown, name: string, max = 500) => {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new HttpError(400, `Invalid ${name}`);
  return value.trim();
};
export const paging = (req: Request) => {
  const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
  return { page, limit: 10, skip: (page - 1) * 10 };
};

const clientUrl = env("CLIENT_URL");
const jwks = createRemoteJWKSet(new URL("/api/auth/jwks", clientUrl));

export async function auth(req: Request, res: Response, next: NextFunction) {
  let id: string | undefined;
  try {
    const token = req.headers.authorization?.replace("Bearer ", "") ?? "";
    id = (await jwtVerify(token, jwks, { issuer: clientUrl, audience: clientUrl })).payload.sub;
  } catch {
    throw new HttpError(401, "Unauthorized");
  }
  const user = await db.collection("user").findOne({ _id: oid(id) });
  if (!user) throw new HttpError(401, "Unauthorized");
  res.locals.user = { ...user, id, role: user.role ?? "donor", status: user.status ?? "active" };
  next();
}
export const roles = (...allowed: string[]) => (req: Request, res: Response, next: NextFunction) => {
  if (!allowed.includes(res.locals.user.role)) throw new HttpError(403, "Forbidden");
  next();
};
export const active = (req: Request, res: Response, next: NextFunction) => {
  if (res.locals.user.status !== "active") throw new HttpError(403, "Your account is blocked");
  next();
};
