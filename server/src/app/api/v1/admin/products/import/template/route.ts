import { csvResponse } from "@/lib/csv";
import { route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { templateCsv } from "@/lib/product-import";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

/** A ready-to-fill spreadsheet with the right columns and two example products (one with variants). */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("catalogue.write") });
  return csvResponse("product-import-template.csv", templateCsv().trimEnd().split("\r\n"));
});
