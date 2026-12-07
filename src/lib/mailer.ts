import "server-only";
import nodemailer from "nodemailer";

// Sends from the company mailboxes over Gmail SMTP with an app password.
// Env per mailbox (same password is used to read mail), e.g. for safety@colibritransinc.com:
//   MAIL_APP_PASSWORD__SAFETY_COLIBRITRANSINC_COM=<16-character Google app password>
export function envKey(address: string) {
  return "MAIL_APP_PASSWORD__" + address.toUpperCase().replace(/[^A-Z0-9]/g, "_");
}

export function senderConfigured(from: string): boolean {
  return !!process.env[envKey(from)];
}

export async function sendMail(opts: { from: string; to: string; subject: string; text: string; attachments?: { filename: string; content: Buffer | Uint8Array }[] }) {
  const pass = process.env[envKey(opts.from)];
  if (!pass) throw new Error(`Sending from ${opts.from} is not connected yet (missing app password).`);
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: opts.from, pass } });
  await t.sendMail({
    from: opts.from, to: opts.to, subject: opts.subject, text: opts.text,
    attachments: opts.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content) })),
  });
}
