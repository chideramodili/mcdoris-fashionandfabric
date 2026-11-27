import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { addressUpdate } from "@/lib/account-schemas";
import { addressJson } from "@/lib/account-serializers";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { dropNulls } from "@/lib/util";
import { requireUser } from "@/lib/session";
import { AddressBookEntry } from "@/models/Address";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const notFound = () => new ApiError(404, "NOT_FOUND", "Address not found.");

export const PATCH = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const user = await requireUser(req);
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound();
  const body = await readJson(req, addressUpdate);
  await connectDb();
  const entry = await AddressBookEntry.findOne({ _id: id, user: user._id });
  if (!entry) throw notFound();

  // Merge, then re-check the US rules on the final combined address (e.g. changing only the country).
  const merged = { ...entry.toObject(), ...dropNulls(body) };
  if (merged.country === "US") {
    if (!/^[A-Za-z]{2}$/.test(merged.state)) throw new ApiError(422, "VALIDATION_ERROR", "Some fields are invalid.", { state: "Use the 2-letter state code, e.g. MD" });
    if (!/^\d{5}(-\d{4})?$/.test(merged.postalCode)) throw new ApiError(422, "VALIDATION_ERROR", "Some fields are invalid.", { postalCode: "Enter a valid ZIP code" });
  }

  const { isDefault, ...fields } = body;
  entry.set(dropNulls(fields));
  if (isDefault === true && !entry.isDefault) {
    await AddressBookEntry.updateMany({ user: user._id }, { $set: { isDefault: false } });
    entry.isDefault = true;
  }
  // The default cannot be un-set directly; choose another address as default instead.
  await entry.save();
  return json({ address: addressJson(entry.toObject()) });
});

export const DELETE = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const user = await requireUser(req);
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound();
  await connectDb();
  const entry = await AddressBookEntry.findOneAndDelete({ _id: id, user: user._id });
  if (!entry) throw notFound();
  if (entry.isDefault) {
    const next = await AddressBookEntry.findOne({ user: user._id }).sort({ createdAt: 1 });
    if (next) await AddressBookEntry.updateOne({ _id: next._id }, { $set: { isDefault: true } });
  }
  return json({ ok: true });
});
