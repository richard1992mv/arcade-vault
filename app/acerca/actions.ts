"use server";

import { Resend } from "resend";
import { confirmationEmail, isHoneypotFilled, ownerEmail, parseContact } from "@/lib/contact-email";

export type ContactState =
  | { status: "idle" }
  | { status: "invalid" } // la validación del servidor falló → shake
  | { status: "sent"; name: string } // nombre tal como lo escribió, para «GRACIAS, …»
  | { status: "error" }; // falta configuración o Resend devolvió error

const ENV_KEYS = ["RESEND_API_KEY", "CONTACT_TO_EMAIL", "CONTACT_FROM_EMAIL"] as const;

/** Envía el mensaje del formulario de contacto de /acerca con Resend. */
export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // 1. Honeypot: éxito aparente sin enviar nada.
  if (isHoneypotFilled(formData)) {
    const name = formData.get("name");
    return { status: "sent", name: typeof name === "string" ? name.trim() : "" };
  }

  // 2. Validación de servidor.
  const input = parseContact(formData);
  if (!input) return { status: "invalid" };

  // 3. Configuración.
  const missing = ENV_KEYS.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error(`[contacto] Faltan variables de entorno: ${missing.join(", ")}`);
    return { status: "error" };
  }
  const to = process.env.CONTACT_TO_EMAIL!;
  const from = process.env.CONTACT_FROM_EMAIL!;
  const resend = new Resend(process.env.RESEND_API_KEY);

  // 4. Correo al dueño. Si falla, el usuario ve la terminal de error.
  try {
    const { error } = await resend.emails.send({ from, to, replyTo: input.email, ...ownerEmail(input) });
    if (error) {
      console.error("[contacto] Resend rechazó el correo al dueño:", error);
      return { status: "error" };
    }
  } catch (err) {
    console.error("[contacto] Error al enviar el correo al dueño:", err);
    return { status: "error" };
  }

  // 5. Confirmación al usuario. Si falla, solo se registra: el mensaje ya llegó al dueño.
  try {
    const { error } = await resend.emails.send({ from, to: input.email, replyTo: to, ...confirmationEmail(input) });
    if (error) console.error("[contacto] Resend rechazó la confirmación al usuario:", error);
  } catch (err) {
    console.error("[contacto] Error al enviar la confirmación al usuario:", err);
  }

  // 6. Éxito.
  return { status: "sent", name: input.name };
}
