const API_URL = process.env.NEXT_PUBLIC_API_URL;

export async function subscribe(email: string): Promise<void> {
  if (!API_URL) throw new Error("The store backend is not connected yet.");

  const response = await fetch(`${API_URL}/newsletter`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) throw new Error("Could not subscribe. Try again.");
}