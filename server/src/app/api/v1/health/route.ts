import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await connectDb();
  await mongoose.connection.db?.admin().ping();
  return json({ status: "ok" });
});
