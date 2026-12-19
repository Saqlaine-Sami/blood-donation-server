import { Router } from "express";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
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

const SYSTEM_PROMPT = `You are LifeThread Assistant, a friendly helper about blood donation.
Only answer basic questions about donor eligibility, preparation, the donation process and aftercare.
Keep every answer short: at most 5 short bullet points or 100 words, in simple language.
Reply in the same language as the user (English or Bangla).
Never diagnose or give personal medical advice. For personal medical questions, tell the user to consult a healthcare professional.
If the question is not about blood donation, politely say you can only help with blood donation.`;

miscRoutes.post("/chat", async (req, res) => {
  const message = text(req.body?.message, "message");
  const history = (Array.isArray(req.body?.history) ? req.body.history : [])
    .filter((m: any) => ["user", "model"].includes(m?.role) && typeof m?.text === "string" && m.text)
    .slice(-6)
    .map((m: any) => ({ role: m.role, parts: [{ text: String(m.text).slice(0, 1500) }] }));
  while (history.length && history[0].role !== "user") history.shift();

  const ai = new GoogleGenAI({ apiKey: env("GEMINI_API_KEY") });
  const stream = await ai.models.generateContentStream({
    model: env("GEMINI_MODEL", "gemini-3.8-flash"),
    contents: [...history, { role: "user", parts: [{ text: message }] }],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      maxOutputTokens: 1000,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  for await (const chunk of stream) res.write(chunk.text ?? "");
  res.end();
});

miscRoutes.post("/contact", async (req, res) => {
  await db.collection("messages").insertOne({
    name: text(req.body?.name, "name", 100), email: text(req.body?.email, "email", 200),
    message: text(req.body?.message, "message", 2000), createdAt: new Date(),
  });
  res.status(201).json({ ok: true });
});