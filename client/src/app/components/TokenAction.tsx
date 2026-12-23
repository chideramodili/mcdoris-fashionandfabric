"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

// Used by the pages people reach from an email link: it reads ?token=..., runs one action
// and shows the result.
function Inner({ run, success }: { run: (token: string) => Promise<string | void>; success: string }) {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<"working" | "done" | "failed">(token ? "working" : "failed");
  const [text, setText] = useState(token ? "" : "This link is not complete.");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    run(token)
      .then((extra) => {
        if (cancelled) return;
        setState("done");
        setText(extra ? `${success} ${extra}` : success);
      })
      .catch((err) => {
        if (cancelled) return;
        setState("failed");
        setText(err instanceof Error ? err.message : "This link is not valid.");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <>
      <p className={`text-sm ${state === "failed" ? "text-red-500" : state === "done" ? "text-green-600" : "text-muted"}`}>
        {state === "working" ? "One moment..." : text}
      </p>
      <p className="mt-8 text-sm">
        <Link href="/" className="underline">Back to the shop</Link>
      </p>
    </>
  );
}

export default function TokenAction(props: { title: string; run: (token: string) => Promise<string | void>; success: string }) {
  return (
    <main className="mx-auto max-w-md px-6 py-20 text-center">
      <h1 className="mb-6 text-3xl">{props.title}</h1>
      <Suspense fallback={null}>
        <Inner run={props.run} success={props.success} />
      </Suspense>
    </main>
  );
}
