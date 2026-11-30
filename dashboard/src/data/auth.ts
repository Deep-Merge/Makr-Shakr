/**
 * Sign-in session.
 *
 * Sample mode (users domain = seed): any seeded user's email signs in with any
 * password of 4+ characters — a front-end gate for demos, NOT security.
 * Live mode (users domain = live): POST /api/v1/auth/login (Phase 3 — real
 * accounts, hashed passwords, server-side sessions).
 */
import { useSyncExternalStore } from "react";
import type { Role } from "./types";
import { api } from "./api";
import { sourceOf } from "./sources";

export interface Session {
  userId: string;
  name: string;
  email: string;
  role: Role;
  avatarColor: string;
  signedInAt: string;
}

const KEY = "ic.session";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(): Session | null {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

let current: Session | null = read();

export class AuthError extends Error {}

export async function signIn(email: string, password: string, remember: boolean): Promise<Session> {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new AuthError("Enter a valid email address.");
  if (password.length < 4) throw new AuthError("Password must be at least 4 characters.");

  let session: Session;
  if (sourceOf("users") === "live") {
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: e, password, remember }),
    });
    if (res.status === 401) throw new AuthError("Incorrect email or password.");
    if (!res.ok) throw new AuthError(res.status === 501 ? "Accounts are not live yet — switch Users to sample in Settings." : "Sign-in is unavailable right now.");
    session = (await res.json()) as Session;
  } else {
    await new Promise((r) => setTimeout(r, 350)); // brief, so the button state is perceptible
    const user = (await api.users()).find((u) => u.email.toLowerCase() === e);
    if (!user) throw new AuthError("Incorrect email or password.");
    session = { userId: user.id, name: user.name, email: user.email, role: user.role, avatarColor: user.avatarColor, signedInAt: new Date().toISOString() };
  }

  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
  (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session));
  current = session;
  emit();
  return session;
}

export function signOut() {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
  current = null;
  emit();
  if (sourceOf("users") === "live") fetch("/api/v1/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
}

export function getSession(): Session | null {
  return current;
}

export function useSession(): Session | null {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => current,
  );
}
