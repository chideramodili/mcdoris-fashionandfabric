import { assertCsrf } from "@/lib/csrf";
import { MAX_ADDRESSES, addressCreate } from "@/lib/account-schemas";
import { addressJson } from "@/lib/account-serializers";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { dropNulls } from "@/lib/util";
import { requireUser } from "@/lib/session";
import { AddressBookEntry } from "@/models/Address";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  await connectDb();
  const list = await AddressBookEntry.find({ user: user._id }).sort({ isDefault: -1, createdAt: 1 }).lean();
  return json({ addresses: list.map(addressJson) });
});

export const POST = route(async (req) => {
  assertCsrf(req);
  const user = await requireUser(req);
  const body = await readJson(req, addressCreate);
  await connectDb();
  const count = await AddressBookEntry.countDocuments({ user: user._id });
  if (count >= MAX_ADDRESSES) throw new ApiError(409, "LIMIT_REACHED", `You can save up to ${MAX_ADDRESSES} addresses.`);
  // The first address is always the default.
  const makeDefault = count === 0 || body.isDefault === true;
  if (makeDefault) await AddressBookEntry.updateMany({ user: user._id }, { $set: { isDefault: false } });
  const created = await AddressBookEntry.create({ ...dropNulls(body), user: user._id, isDefault: makeDefault });
  return json({ address: addressJson(created.toObject()) }, { status: 201 });
});
