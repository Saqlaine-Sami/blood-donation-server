import { Router } from "express";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { db, auth, env, HttpError } from "../core.js";

const funds = db.collection("funds");
export const fundRoutes = Router();

fundRoutes.get("/", auth, async (req, res) => {
  res.json(await funds.find({ status: "paid" }, { projection: { name: 1, amount: 1, paidAt: 1 } }).sort({ paidAt: -1 }).toArray());
});

fundRoutes.post("/init", auth, async (req, res) => {
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount < 1 || amount > 10000) throw new HttpError(400, "Amount must be between 1 and 10000 USD");
  const { id, name, email } = res.locals.user;
  const tranId = randomUUID();
  await funds.insertOne({ tranId, userId: id, name, amount, status: "pending" });
  const stripe = new Stripe(env("STRIPE_SECRET_KEY"));
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    metadata: { tranId },
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: Math.round(amount * 100), product_data: { name: "Donation to LifeThread" } } }],
    success_url: `${env("SERVER_URL")}/api/funds/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env("CLIENT_URL")}/funding?payment=cancel`,
  });
  res.json({ url: session.url });
});

fundRoutes.get("/success", async (req, res) => {
  let paid = false;
  try {
    const stripe = new Stripe(env("STRIPE_SECRET_KEY"));
    const session = await stripe.checkout.sessions.retrieve(String(req.query.session_id));
    const fund = await funds.findOne({ tranId: session.metadata?.tranId });
    if (fund && session.payment_status === "paid" && session.amount_total === Math.round(fund.amount * 100)) {
      await funds.updateOne({ _id: fund._id, status: "pending" }, { $set: { status: "paid", paidAt: new Date() } });
      paid = true;
    }
  } catch (error) {
    console.error(error);
  }
  res.redirect(303, `${env("CLIENT_URL")}/funding?payment=${paid ? "success" : "failed"}`);
});