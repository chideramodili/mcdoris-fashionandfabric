import { User, SignupData } from "../types/user";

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

export async function signup(data: SignupData): Promise<User> {
  const response = await request("/auth/signup", data);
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

export async function requestPasswordReset(email: string): Promise<void> {
  const response = await request("/auth/forgot-password", { email });
  if (!response.ok) throw new Error("Could not send the code. Try again.");
}

export async function verifyResetCode(
  email: string,
  code: string
): Promise<void> {
  const response = await request("/auth/verify-code", { email, code });
  if (!response.ok) throw new Error("That code is wrong or has expired.");
}

export async function resetPassword(
  email: string,
  code: string,
  password: string
): Promise<void> {
  const response = await request("/auth/reset-password", {
    email,
    code,
    password,
  });
  if (!response.ok) {
    throw new Error("Could not reset your password. Request a new code.");
  }
}