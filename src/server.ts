import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import { env } from "./core.js";
import { userRoutes } from "./modules/users.js";
import { requestRoutes } from "./modules/requests.js";
import { fundRoutes } from "./modules/funds.js";
import { miscRoutes } from "./modules/misc.js";

const app = express();
app.use(cors({ origin: env("CLIENT_URL") }));
app.use(express.json(), express.urlencoded({ extended: false }));
app.get("/", (req, res) => { res.json({ message: "Blood Donation API is running" }); });
app.use("/api", userRoutes, miscRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/funds", fundRoutes);
app.use((req, res) => { res.status(404).json({ message: "Route not found" }); });

const onError: ErrorRequestHandler = (error, req, res, next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ message: status >= 500 ? "Internal server error" : error.message });
};
app.use(onError);
app.listen(env("PORT", "5000"), () => console.log("Server started"));
export default app;
