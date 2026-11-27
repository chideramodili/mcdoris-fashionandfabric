import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { getEnv } from "@/lib/env";
import { ApiError, json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB covers phone photos
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const bodySchema = z.object({ type: z.string(), payload: z.unknown().optional() }).loose();

/**
 * Image upload, step 1 of 2. The admin's browser asks this route for a one-time upload permission;
 * only signed-in staff who may edit the catalogue get one. The browser then sends the file straight to
 * Vercel Blob, so large photos never pass through our server. The resulting https link is saved on the
 * product with PATCH /admin/products/:id (images[].url).
 *
 * Frontend (in the admin app):
 *   import { upload } from "@vercel/blob/client";
 *   const blob = await upload(file.name, file, {
 *     access: "public",
 *     handleUploadUrl: "/api/v1/admin/uploads",
 *     headers: { "X-CSRF-Token": csrfToken },
 *   });
 *   // blob.url is the image link
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  await rateLimit("admin-upload", String(actor._id), 200, 60 * 60);

  const token = getEnv().BLOB_READ_WRITE_TOKEN;
  if (!token) throw new ApiError(503, "UPLOADS_NOT_CONFIGURED", "Image uploads are not set up yet.");

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");

  const result = await handleUpload({
    token,
    request: req,
    body: parsed.data as HandleUploadBody,
    onBeforeGenerateToken: async (pathname) => {
      if (!/^[\w\-. ()]{1,120}$/.test(pathname)) throw new ApiError(422, "VALIDATION_ERROR", "Invalid file name.");
      await audit(req, actor, "upload.token_issued", { entity: "upload", entityId: pathname });
      return {
        allowedContentTypes: ALLOWED_TYPES,
        maximumSizeInBytes: MAX_BYTES,
        addRandomSuffix: true,
      };
    },
  });
  return json(result);
});
