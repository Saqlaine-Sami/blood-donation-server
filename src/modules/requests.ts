import { Router, type Request } from "express";
import { db, auth, roles, active, oid, text, paging, HttpError } from "../core.js";

const requests = db.collection("requests");
const fields = ["recipientName", "district", "upazila", "hospital", "address", "bloodGroup", "date", "time", "message"];
const read = (body: any) => Object.fromEntries(fields.map((f) => [f, text(body?.[f], f, 2000)]));
export const requestRoutes = Router();

async function list(req: Request, base: object) {
  const { page, limit, skip } = paging(req);
  const status = String(req.query.status ?? "");
  const filter = ["pending", "inprogress", "done", "canceled"].includes(status) ? { ...base, status } : base;
  const [items, total] = await Promise.all([
    requests.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(), requests.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.ceil(total / limit) };
}
const find = async (id: unknown) => {
  const doc = await requests.findOne({ _id: oid(id) });
  if (!doc) throw new HttpError(404, "Request not found");
  return doc;
};
const canManage = (doc: any, user: any) => {
  if (doc.requesterId !== user.id && user.role !== "admin") throw new HttpError(403, "Forbidden");
};

requestRoutes.get("/pending", async (req, res) => {
  const projection = { recipientName: 1, district: 1, upazila: 1, bloodGroup: 1, date: 1, time: 1 };
  res.json(await requests.find({ status: "pending" }, { projection }).sort({ date: 1 }).toArray());
});
requestRoutes.get("/mine", auth, async (req, res) => { res.json(await list(req, { requesterId: res.locals.user.id })); });
requestRoutes.get("/", auth, roles("admin", "volunteer"), async (req, res) => { res.json(await list(req, {})); });
requestRoutes.get("/:id", auth, async (req, res) => { res.json(await find(req.params.id)); });

requestRoutes.post("/", auth, active, async (req, res) => {
  const { id, name, email } = res.locals.user;
  const result = await requests.insertOne({ ...read(req.body), requesterId: id, requesterName: name, requesterEmail: email, status: "pending", createdAt: new Date() });
  res.status(201).json({ id: result.insertedId });
});
requestRoutes.put("/:id", auth, async (req, res) => {
  const doc = await find(req.params.id);
  canManage(doc, res.locals.user);
  await requests.updateOne({ _id: doc._id }, { $set: read(req.body) });
  res.json({ ok: true });
});
requestRoutes.delete("/:id", auth, async (req, res) => {
  const doc = await find(req.params.id);
  canManage(doc, res.locals.user);
  await requests.deleteOne({ _id: doc._id });
  res.json({ ok: true });
});
requestRoutes.patch("/:id/donate", auth, active, async (req, res) => {
  const { id, name, email } = res.locals.user;
  const result = await requests.updateOne(
    { _id: oid(req.params.id), status: "pending", requesterId: { $ne: id } },
    { $set: { status: "inprogress", donor: { id, name, email } } });
  if (!result.modifiedCount) throw new HttpError(409, "You cannot donate to this request");
  res.json({ ok: true });
});
requestRoutes.patch("/:id/status", auth, async (req, res) => {
  const doc = await find(req.params.id);
  const { user } = res.locals;
  const staff = ["admin", "volunteer"].includes(user.role);
  if (!staff && doc.requesterId !== user.id) throw new HttpError(403, "Forbidden");
  const status = req.body?.status;
  const allowed = (doc.status === "inprogress" && ["done", "canceled"].includes(status)) ||
    (staff && doc.status === "pending" && status === "canceled");
  if (!allowed) throw new HttpError(400, "Status change not allowed");
  await requests.updateOne({ _id: doc._id, status: doc.status }, { $set: { status } });
  res.json({ ok: true });
});
