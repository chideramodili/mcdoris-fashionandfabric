"use client";

import { useEffect, useState } from "react";
import BackButton from "./BackButton";

export default function AuthShell({
  title,
  subtitle,
  image,
  page,
  children,
}: {
  title: string;
  subtitle?: string;
  image?: string; // use this to force a picture
  page?: string; // "login" or "signup": which admin picture to show
  children: React.ReactNode;
}) {
  const [adminImage, setAdminImage] = useState("");

  // Ask the server for the picture the admin uploaded for this page.
  useEffect(() => {
    if (!page || image) return;
    fetch("/api/site-images")
      .then((res) => res.json())
      .then((images: Record<string, string | undefined>) =>
        setAdminImage(images[page] ?? "")
      )
      .catch(() => setAdminImage(""));
  }, [page, image]);

  const picture = image || adminImage;

  return (
    <main className="grid min-h-screen md:grid-cols-2">
      {/* Left: the form */}
      <section className="flex flex-col px-6 py-6 md:px-16">
        <div>
          <BackButton />
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>

      {/* Right: the picture. Hidden on phones. */}
      <aside className="hidden bg-gray-200 md:block">
        {picture && (
          <img src={picture} alt="" className="h-full w-full object-cover" />
        )}
      </aside>
    </main>
  );
}