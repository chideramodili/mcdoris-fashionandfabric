import { User, SignupData } from "../types/user";
import { api, ApiError, apiBase } from "./backend";

type BackendUser = { id: string; name: string; email: string };
const toUser = (u: BackendUser): User => ({ id: u.id, name: u.name, email: u.email });

// Turns a backend problem into one clear sentence for the form.
function say(err: unknown, fallback: string): Error {
  if (err instanceof ApiError) {
    const first = Object.values(err.fields)[0];
    if (err.status === 422 && first) return new Error(first);
    if (err.status === 0 || err.status >= 429) return new Error(err.message);
    if (err.status === 423) return new Error("This account is locked for a little while. Try again later.");
  }
  return new Error(fallback);
}

export async function login(email: string, password: string): Promise<User> {
  try {
    const res = await api<{ user: BackendUser }>("/auth/login", { method: "POST", body: { email, password } });
    return toUser(res.user);
  } catch (err) {
    throw say(err, "Wrong email or password.");
  }
}

export async function signup(data: SignupData): Promise<User> {
  try {
    const res = await api<{ user: BackendUser }>("/auth/register", {
      method: "POST",
      body: {
        name: `${data.firstName} ${data.lastName}`.trim(),
        email: data.email,
        password: data.password,
        phone: data.phone || undefined,
        language: "en",
        marketingConsent: false,
      },
    });
    return toUser(res.user);
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) throw new Error("An account with this email already exists.");
    throw say(err, "Could not create your account.");
  }
}

export async function logout(): Promise<void> {
  await api("/auth/logout", { method: "POST" }).catch(() => {});
}

export async function getCurrentUser(): Promise<User | null> {
  if (!apiBase()) return null;
  try {
    const res = await api<{ user: BackendUser }>("/auth/me");
    return toUser(res.user);
  } catch {
    return null;
  }
}

// Password reset works by email link: the person gets a link to /reset-password?token=...
export async function requestPasswordReset(email: string): Promise<void> {
  try {
    await api("/auth/forgot-password", { method: "POST", body: { email } });
  } catch (err) {
    throw say(err, "Could not send the email. Try again.");
  }
}

export async function resetPasswordWithToken(token: string, newPassword: string): Promise<void> {
  try {
    await api("/auth/reset-password", { method: "POST", body: { token, newPassword } });
  } catch (err) {
    throw say(err, "This link is wrong or has expired. Request a new one.");
  }
}

export async function verifyEmailToken(token: string): Promise<void> {
  try {
    await api("/auth/verify-email", { method: "POST", body: { token } });
  } catch (err) {
    throw say(err, "This link is wrong or has expired.");
  }
}

export async function confirmNewsletter(token: string): Promise<{ welcomeCode?: string }> {
  try {
    const res = await api<{ welcomeCode?: string | null; code?: string | null }>("/newsletter/confirm", { method: "POST", body: { token } });
    return { welcomeCode: res.welcomeCode ?? res.code ?? undefined };
  } catch (err) {
    throw say(err, "This link is wrong or has expired.");
  }
}

export async function unsubscribeEmails(token: string): Promise<void> {
  try {
    await api("/marketing/unsubscribe", { method: "POST", body: { token } });
  } catch (err) {
    throw say(err, "This link is not valid.");
  }
}
