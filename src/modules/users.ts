import { Router } from "express";
import { db, auth, roles, oid, text, paging, HttpError } from "../core.js";

const users = db.collection("user");
const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const userRoutes = Router();

userRoutes.get("/donors", async (req, res) => {
  const { bloodGroup, district, upazila } = req.query;
  const filter = {
    bloodGroup: text(bloodGroup, "bloodGroup"), district: text(district, "district"),
    upazila: text(upazila, "upazila"), status: "active", role: "donor",
  };
  res.json(await users.find(filter, { projection: { name: 1, email: 1, image: 1, bloodGroup: 1, district: 1, upazila: 1 } }).toArray());
});

userRoutes.get("/users/me", auth, (req, res) => { res.json(res.locals.user); });

userRoutes.patch("/users/me", auth, async (req, res) => {
  const update: Record<string, string> = {};
  for (const key of ["name", "image", "district", "upazila", "bloodGroup"]) {
    if (req.body?.[key] !== undefined) update[key] = text(req.body[key], key);
  }
  if (update.bloodGroup && !groups.includes(update.bloodGroup)) throw new HttpError(400, "Invalid bloodGroup");
  if (Object.keys(update).length) await users.updateOne({ _id: oid(res.locals.user.id) }, { $set: update });
  res.json({ ok: true });
});

userRoutes.get("/users", auth, roles("admin"), async (req, res) => {
  const { page, limit, skip } = paging(req);
  const status = String(req.query.status ?? "");
  const filter = ["active", "blocked"].includes(status) ? { status } : {};
  const [items, total] = await Promise.all([
    users.find(filter).skip(skip).limit(limit).toArray(), users.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

userRoutes.patch("/users/:id", auth, roles("admin"), async (req, res) => {
  if (req.params.id === res.locals.user.id) throw new HttpError(400, "You cannot change your own account");
  const { role, status } = req.body ?? {};
  const update: Record<string, string> = {};
  if (["volunteer", "admin"].includes(role)) update.role = role;
  if (["active", "blocked"].includes(status)) update.status = status;
  if (!Object.keys(update).length) throw new HttpError(400, "Nothing to update");
  await users.updateOne({ _id: oid(req.params.id) }, { $set: update });
  res.json({ ok: true });
});
