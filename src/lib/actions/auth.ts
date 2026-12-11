"use server";

import { redirect } from "next/navigation";
import {
  consumeCode,
  consumeLinkToken,
  destroySession,
  sanitizeNext,
  signInWithEmail,
  startEmailLogin,
} from "@/lib/auth";
import { str } from "@/lib/validation";

export type FormState = { ok?: boolean; error?: string; message?: string; email?: string } | undefined;

export async function requestLoginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = str(form.get("email"));
  const next = sanitizeNext(str(form.get("next")));
  try {
    const result = await startEmailLogin(email, next);
    if (!result.ok) return { error: result.error, email };
    return { ok: true, email: email.trim().toLowerCase() };
  } catch (err) {
    console.error("[login] could not send email", err);
    return { error: "We couldn't send the sign-in email right now. Please try again in a minute.", email };
  }
}

export async function verifyCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = str(form.get("email"));
  const next = sanitizeNext(str(form.get("next")));
  const verified = await consumeCode(email, str(form.get("code")));
  if (!verified) return { ok: true, email, error: "That code is incorrect or has expired." };
  let destination: string;
  try {
    const user = await signInWithEmail(verified);
    destination = user.onboarded ? next : "/onboarding";
  } catch {
    return { ok: true, email, error: "This account cannot sign in. Please contact the administrators." };
  }
  redirect(destination);
}

export async function verifyLinkAction(_prev: FormState, form: FormData): Promise<FormState> {
  const next = sanitizeNext(str(form.get("next")));
  const email = await consumeLinkToken(str(form.get("token")));
  if (!email) return { error: "This sign-in link is invalid, expired, or was already used. Please request a new one." };
  let destination: string;
  try {
    const user = await signInWithEmail(email);
    destination = user.onboarded ? next : "/onboarding";
  } catch {
    return { error: "This account cannot sign in. Please contact the administrators." };
  }
  redirect(destination);
}

export async function signOutAction() {
  await destroySession();
  redirect("/login");
}
