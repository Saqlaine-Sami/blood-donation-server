import { Router } from "express";
import { GoogleGenAI } from "@google/genai";
import { db, auth, env, text } from "../core.js";

export const miscRoutes = Router();

miscRoutes.get("/stats", auth, async (req, res) => {
  const { id, role } = res.locals.user;
  const staff = role !== "donor";
  const match = staff ? {} : { requesterId: id };
  const byStatus = await db.collection("requests").aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray();
  if (!staff) return void res.json({ byStatus });
  const donors = await db.collection("user").countDocuments({ role: { $in: ["donor", null] } });
  const [funding] = await db.collection("funds").aggregate([{ $match: { status: "paid" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]).toArray();
  res.json({ donors, funding: funding?.total ?? 0, requests: await db.collection("requests").countDocuments(), byStatus });
});

miscRoutes.post("/chat", async (req, res) => {
  const message = text(req.body?.message, "message");
  const ai = new GoogleGenAI({ apiKey: env("GEMINI_API_KEY") });
  const reply = await ai.models.generateContent({
    model: env("GEMINI_MODEL", "gemini-3.8-flash"),
    contents: message,
    config: { systemInstruction: "Answer only basic blood donation questions (eligibility, preparation, process, aftercare) in simple language. Never diagnose. Always advise consulting a healthcare professional for personal medical advice. Reply in the user's language." },
  });
  res.json({ reply: reply.text });
});

miscRoutes.post("/contact", async (req, res) => {
  await db.collection("messages").insertOne({
    name: text(req.body?.name, "name", 100), email: text(req.body?.email, "email", 200),
    message: text(req.body?.message, "message", 2000), createdAt: new Date(),
  });
  res.status(201).json({ ok: true });
});
