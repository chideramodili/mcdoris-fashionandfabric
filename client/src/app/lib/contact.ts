const API_URL = process.env.NEXT_PUBLIC_API_URL;

export async function sendContactMessage(data: {
  name: string;
  email: string;
  message: string;
}): Promise<void> {
  if (!API_URL) throw new Error("The store backend is not connected yet.");

  const response = await fetch(`${API_URL}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) throw new Error("Could not send your message. Try again.");
}