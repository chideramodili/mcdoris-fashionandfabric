import { NextResponse } from "next/server";
import { getSiteImages } from "../../lib/siteImages";

// Lets client pages (like login) ask for the site pictures.
export async function GET() {
  const images = await getSiteImages();
  return NextResponse.json(images);
}