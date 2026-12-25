import { NextResponse } from "next/server";
import { mergeContent, readPreview, writePreview } from "../../lib/pageContent";

function disabled() {
  return (
    process.env.NODE_ENV === "production" ||
    Boolean(process.env.API_URL) ||
    Boolean(process.env.NEXT_PUBLIC_API_URL)
  );
}

export async function GET() {
  if (disabled()) return NextResponse.json({}, { status: 404 });
  return NextResponse.json(readPreview());
}

export async function PUT(request: Request) {
  if (disabled()) return NextResponse.json({}, { status: 404 });
  const data = await request.json();
  writePreview(mergeContent(data));
  return NextResponse.json({ ok: true });
}