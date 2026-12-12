/**
 * Funciones puras del formulario de contacto (SPEC 03): validación, escape y contenido de
 * los dos correos. No importa `resend`; la Server Action es la que envía.
 */

export const CONTACT_LIMITS = { name: 60, email: 254, msg: 2000 } as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ContactInput = { name: string; email: string; msg: string };

/** Lee y valida los campos del `FormData`. Devuelve los valores tras `trim` o `null` si no son válidos. */
export function parseContact(formData: FormData): ContactInput | null {
  const get = (key: string) => {
    const v = formData.get(key);
    return typeof v === "string" ? v.trim() : "";
  };
  const name = get("name");
  const email = get("email");
  const msg = get("msg");

  if (!name || name.length > CONTACT_LIMITS.name) return null;
  if (!email || email.length > CONTACT_LIMITS.email || !EMAIL_RE.test(email)) return null;
  if (!msg || msg.length > CONTACT_LIMITS.msg) return null;
  return { name, email, msg };
}

/** `true` si el honeypot `website` llegó con contenido. */
export function isHoneypotFilled(formData: FormData): boolean {
  const v = formData.get("website");
  return typeof v === "string" && v.trim() !== "";
}

/** Escapa `& < > " '` para insertar texto del usuario en HTML. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escapa y convierte saltos de línea en `<br>`. */
function multilineHtml(value: string): string {
  return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>");
}

/** Quita `\r` y `\n` para que el nombre no inyecte cabeceras en el asunto. */
function singleLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export type EmailContent = { subject: string; text: string; html: string };

/** Correo al dueño del sitio con nombre, correo y mensaje del usuario. */
export function ownerEmail({ name, email, msg }: ContactInput): EmailContent {
  const safeName = singleLine(name);
  return {
    subject: `[Arcade Vault] Mensaje de ${safeName}`,
    text: [
      "Nuevo mensaje desde el formulario de contacto de Arcade Vault.",
      "",
      `Nombre: ${safeName}`,
      `Correo: ${email}`,
      "",
      "Mensaje:",
      msg,
    ].join("\n"),
    html: [
      "<p>Nuevo mensaje desde el formulario de contacto de Arcade Vault.</p>",
      `<p><strong>Nombre:</strong> ${escapeHtml(safeName)}<br>`,
      `<strong>Correo:</strong> ${escapeHtml(email)}</p>`,
      "<p><strong>Mensaje:</strong></p>",
      `<p>${multilineHtml(msg)}</p>`,
    ].join("\n"),
  };
}

/** Correo de confirmación al usuario, con acuse de recibo y copia de su mensaje. */
export function confirmationEmail({ name, msg }: ContactInput): EmailContent {
  const safeName = singleLine(name);
  return {
    subject: "ARCADE VAULT · Mensaje recibido",
    text: [
      `Hola, ${safeName}:`,
      "",
      "Recibimos tu mensaje. Te responderemos en 24-48h.",
      "",
      "Copia de tu mensaje:",
      msg,
      "",
      "— Arcade Vault",
    ].join("\n"),
    html: [
      `<p>Hola, ${escapeHtml(safeName)}:</p>`,
      "<p>Recibimos tu mensaje. Te responderemos en 24-48h.</p>",
      "<p><strong>Copia de tu mensaje:</strong></p>",
      `<blockquote>${multilineHtml(msg)}</blockquote>`,
      "<p>— Arcade Vault</p>",
    ].join("\n"),
  };
}
