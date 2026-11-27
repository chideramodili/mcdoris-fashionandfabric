import { login } from "@/lib/auth-flow";
import { route } from "@/lib/errors";

export const dynamic = "force-dynamic";

export const POST = route(async (req) => login(req, "customer"));
