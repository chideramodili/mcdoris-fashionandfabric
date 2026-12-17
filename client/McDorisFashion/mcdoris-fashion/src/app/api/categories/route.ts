import { NextResponse } from "next/server";
import { getCategories } from "../../lib/categories";

// /api/categories        -> all category names (header dropdown)
// /api/categories?home=1 -> only the ones ticked "Show on homepage"
export async function GET(request: Request) {
  const home = new URL(request.url).searchParams.get("home") === "1";
  const all = await getCategories();
  const names = all.filter((c) => !home || c.showOnHome).map((c) => c.name);
  return NextResponse.json(names);
}