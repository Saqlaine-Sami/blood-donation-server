import "dotenv/config";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);
try {
  const requests = client.db(process.env.DB_NAME || "bloodDonation").collection("requests");
  const demo = await requests.find({ demo: true }).sort({ createdAt: 1 }).toArray();
  const now = Date.now();
  for (const [i, request] of demo.entries()) {
    const daysAgo = Math.round(((demo.length - 1 - i) * 40) / demo.length);
    await requests.updateOne({ _id: request._id }, { $set: { createdAt: new Date(now - daysAgo * 86400000) } });
  }
  console.log(`Updated ${demo.length} demo requests.`);
} finally {
  await client.close();
}