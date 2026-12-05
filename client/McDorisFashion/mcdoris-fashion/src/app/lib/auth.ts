import { User } from "../types/user";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function request(path: string, body?: object): Promise<Response> {
  if (!API_URL) throw new Error("The store backend is not connected yet.");

  return fetch(`${API_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: "include",
  });
}

export async function login(email: string, password: string): Promise<User> {
  const response = await request("/auth/login", { email, password });
  if (!response.ok) throw new Error("Wrong email or password.");
  return response.json();
}

export async function signup(
  name: string,
  email: string,
  password: string
): Promise<User> {
  const response = await request("/auth/signup", { name, email, password });
  if (response.status === 409) {
    throw new Error("An account with this email already exists.");
  }
  if (!response.ok) throw new Error("Could not create your account.");
  return response.json();
}

export async function logout(): Promise<void> {
  await request("/auth/logout", {});
}

export async function getCurrentUser(): Promise<User | null> {
  if (!API_URL) return null;
  const response = await request("/auth/me");
  if (!response.ok) return null;
  return response.json();
}