import { NextResponse } from "next/server";
import { getProducts } from "../../lib/api";

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "")
    .trim()
    .toLowerCase();

  if (!q) return NextResponse.json([]);

  const products = await getProducts();

  const results = products
    .filter((p) =>
      [p.name, p.brand, p.category].some((field) =>
        field.toLowerCase().includes(q)
      )
    )
    .slice(0, 5)
    .map((p) => ({ id: p.id, name: p.name, price: p.price, image: p.image }));

  return NextResponse.json(results);
}