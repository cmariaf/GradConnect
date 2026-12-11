import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/db";
import { outbox } from "@/db/schema";
import { config, isProduction } from "./config";

export interface MailInput {
  to: string;
  subject: string;
  text: string;
  cc?: string;
  replyTo?: string;
  /** Short label, e.g. "login", "request" — used in the dev mailbox. */
  kind: string;
}

let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) return transporter;
  const host = process.env.SMTP_HOST;
  if (!host) {
    transporter = null;
    return null;
  }
  const port = Number(process.env.SMTP_PORT ?? 587);
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
  });
  return transporter;
}

export function emailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST);
}

/** Demo accounts use the reserved .invalid TLD and must never receive real email. */
function isUndeliverable(address: string): boolean {
  return /\.invalid$/i.test(address.trim());
}

function fromAddress(): string {
  const from = process.env.EMAIL_FROM ?? process.env.SMTP_USER ?? "no-reply@localhost";
  return from.includes("<") ? from : `"${config.appName}" <${from}>`;
}

/**
 * Sends an email. Without SMTP configured (local development) the message is stored
 * in the database and shown at /dev/mailbox instead of being sent.
 * Throws if sending fails in production, so callers can show an error.
 */
export async function sendMail(input: MailInput): Promise<void> {
  const t = getTransporter();
  const cc = input.cc && !isUndeliverable(input.cc) ? input.cc : undefined;

  if (!t) {
    if (isProduction && process.env.ALLOW_NO_EMAIL !== "true") {
      throw new Error("Email is not configured (SMTP_HOST is missing).");
    }
    await db.insert(outbox).values({
      to: input.to,
      cc: cc ?? "",
      replyTo: input.replyTo ?? "",
      subject: input.subject,
      text: input.text,
      kind: input.kind,
      delivered: false,
    });
    console.info(`[mail:dev] to=${input.to} subject="${input.subject}" (see /dev/mailbox)`);
    return;
  }

  if (isUndeliverable(input.to)) return;

  await t.sendMail({
    from: fromAddress(),
    to: input.to,
    cc,
    replyTo: input.replyTo,
    subject: input.subject,
    text: input.text,
  });
}

/** Like sendMail but never throws — for non-critical notifications. */
export async function trySendMail(input: MailInput): Promise<boolean> {
  try {
    await sendMail(input);
    return true;
  } catch (err) {
    console.error(`[mail] failed to send "${input.kind}" email:`, err);
    return false;
  }
}

export function footer(): string {
  return `\n\n—\nSent via ${config.appName} for the ${config.institution.shortName} community. You can change your email preferences in Settings.`;
}
