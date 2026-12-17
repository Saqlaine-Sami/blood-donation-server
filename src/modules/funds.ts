import { Router } from "express";
import { randomUUID } from "node:crypto";
import { db, auth, env, HttpError } from "../core.js";

const funds = db.collection("funds");
const gateway = () => `https://${process.env.SSL_LIVE === "true" ? "securepay" : "sandbox"}.sslcommerz.com`;
export const fundRoutes = Router();

fundRoutes.get("/", auth, async (req, res) => {
  res.json(await funds.find({ status: "paid" }, { projection: { name: 1, amount: 1, paidAt: 1 } }).sort({ paidAt: -1 }).toArray());
});

fundRoutes.post("/init", auth, async (req, res) => {
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount < 10 || amount > 500000) throw new HttpError(400, "Amount must be 10 to 500000 BDT");
  const { id, name, email } = res.locals.user;
  const tranId = randomUUID();
  await funds.insertOne({ tranId, userId: id, name, amount, status: "pending" });
  const back = (result: string) => `${env("SERVER_URL")}/api/funds/${result}`;
  const body = new URLSearchParams({
    store_id: env("SSL_STORE_ID"), store_passwd: env("SSL_STORE_PASSWORD"),
    total_amount: String(amount), currency: "BDT", tran_id: tranId,
    success_url: back("success"), fail_url: back("fail"), cancel_url: back("cancel"),
    cus_name: name, cus_email: email, cus_add1: "Dhaka", cus_city: "Dhaka", cus_country: "Bangladesh",
    cus_phone: "01700000000", shipping_method: "NO", product_name: "Donation",
    product_category: "Donation", product_profile: "non-physical-goods",
  });
  const data: any = await (await fetch(`${gateway()}/gwprocess/v4/api.php`, { method: "POST", body })).json();
  if (!data.GatewayPageURL) throw new HttpError(502, "Payment gateway error");
  res.json({ url: data.GatewayPageURL });
});

fundRoutes.post("/success", async (req, res) => {
  const query = new URLSearchParams({
    val_id: String(req.body?.val_id ?? ""), store_id: env("SSL_STORE_ID"),
    store_passwd: env("SSL_STORE_PASSWORD"), format: "json",
  });
  const data: any = await (await fetch(`${gateway()}/validator/api/validationserverAPI.php?${query}`)).json();
  const fund = await funds.findOne({ tranId: String(data.tran_id) });
  const paid = ["VALID", "VALIDATED"].includes(data.status) && fund && Number(data.amount) === fund.amount;
  if (paid) await funds.updateOne({ _id: fund._id, status: "pending" }, { $set: { status: "paid", paidAt: new Date() } });
  res.redirect(303, `${env("CLIENT_URL")}/funding?payment=${paid ? "success" : "failed"}`);
});
for (const result of ["fail", "cancel"]) {
  fundRoutes.post(`/${result}`, (req, res) => { res.redirect(303, `${env("CLIENT_URL")}/funding?payment=${result}`); });
}
