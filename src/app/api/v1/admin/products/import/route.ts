import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { applyProductImport, importSchema, runProductImport, IMPORT_MAX_ROWS } from "@/lib/product-import";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Bulk product import from a CSV file (send its text in `csv`). `dryRun` defaults to TRUE: you get a full report of what would happen and every
 * problem row, and nothing is saved. Send `dryRun:false` to save; if even one row has a problem, nothing is saved at all.
 * `onExisting`: "skip" (default) leaves products whose slug already exists alone; "update" changes them with the cells you filled in (blank cells are left as they are).
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  const input = await readJson(req, importSchema);
  await connectDb();
  const result = await runProductImport(input);
  const summary = {
    rows: result.plan.length,
    create: result.plan.filter((p) => p.action === "create").length,
    update: result.plan.filter((p) => p.action === "update").length,
    skip: result.plan.filter((p) => p.action === "skip").length,
    problems: result.issues.length,
  };
  if (!result.ok) {
    if (input.dryRun) return json({ dryRun: true, ok: false, summary, issues: result.issues, plan: result.plan });
    return json({ error: { code: "IMPORT_INVALID", message: `Nothing was saved. Fix the ${result.issues.length} problem(s) and try again.` }, summary, issues: result.issues, plan: result.plan }, { status: 422 });
  }
  if (input.dryRun) return json({ dryRun: true, ok: true, summary, issues: [], plan: result.plan, limit: IMPORT_MAX_ROWS });
  const done = await applyProductImport(result.built!);
  await audit(req, actor, "product.import", { entity: "product", entityId: "bulk", after: { ...done, skipped: summary.skip, onExisting: input.onExisting } });
  return json({ dryRun: false, ok: true, summary, ...done, plan: result.plan }, { status: 201 });
});
