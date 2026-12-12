"use client";

import { useActionState, useState, type FormEvent, type ReactNode } from "react";
import { sendContactMessage, type ContactState } from "@/app/acerca/actions";

type Values = { name: string; email: string; msg: string };

const EMPTY: Values = { name: "", email: "", msg: "" };
const INITIAL: ContactState = { status: "idle" };

/**
 * Capa externa: guarda los valores controlados y el contador `attempt`. Cambiar la `key`
 * del componente interno reinicia el estado de `useActionState` a `idle`.
 * - «ENVIAR OTRO MENSAJE» vacía los valores e incrementa `attempt`.
 * - «REINTENTAR» solo incrementa `attempt`, así que los datos se conservan.
 */
export function ContactForm() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [attempt, setAttempt] = useState(0);

  return (
    <ContactFormInner
      key={attempt}
      values={values}
      onChange={setValues}
      onSendAnother={() => {
        setValues(EMPTY);
        setAttempt((a) => a + 1);
      }}
      onRetry={() => setAttempt((a) => a + 1)}
    />
  );
}

function ContactFormInner({
  values,
  onChange,
  onSendAnother,
  onRetry,
}: {
  values: Values;
  onChange: (v: Values) => void;
  onSendAnother: () => void;
  onRetry: () => void;
}) {
  const [state, formAction, isPending] = useActionState(sendContactMessage, INITIAL);
  const [shake, setShake] = useState(false);

  // Un `invalid` del servidor también sacude el formulario. Se ajusta el estado durante el
  // render al detectar un resultado nuevo, sin un efecto.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state.status === "invalid") setShake(true);
  }

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (!values.name.trim() || !values.email.trim() || !values.msg.trim()) {
      e.preventDefault();
      setShake(true);
    }
  };

  const set = (field: keyof Values) => (e: { target: { value: string } }) =>
    onChange({ ...values, [field]: e.target.value });

  let content: ReactNode;
  if (state.status === "sent") {
    content = (
      <Terminal variant="success">
        <div className="line dim">[OK] Conectando con servidor…</div>
        <div className="line dim">[OK] Validando contenido…</div>
        <div className="line dim">[OK] Transmitiendo paquete…</div>
        <div className="line success">
          &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {state.name.toUpperCase()}.
          <span className="caret">_</span>
        </div>
        <div style={{ marginTop: 18 }}>
          <button className="btn ghost" type="button" onClick={onSendAnother}>
            ENVIAR OTRO MENSAJE
          </button>
        </div>
      </Terminal>
    );
  } else if (state.status === "error") {
    content = (
      <Terminal variant="error">
        <div className="line dim">[OK] Conectando con servidor…</div>
        <div className="line dim">[OK] Validando contenido…</div>
        <div className="line error">[ERR] Fallo al transmitir paquete.</div>
        <div className="line success">
          &gt; NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO EN UNOS MINUTOS.
          <span className="caret">_</span>
        </div>
        <div style={{ marginTop: 18 }}>
          <button className="btn ghost" type="button" onClick={onRetry}>
            REINTENTAR
          </button>
        </div>
      </Terminal>
    );
  } else {
    content = (
      <>
        <div className="field">
          <label htmlFor="contact-name">NOMBRE</label>
          <input
            id="contact-name"
            name="name"
            maxLength={60}
            value={values.name}
            onChange={set("name")}
            readOnly={isPending}
            placeholder="px_kai"
          />
        </div>
        <div className="field">
          <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
          <input
            id="contact-email"
            name="email"
            type="email"
            maxLength={254}
            value={values.email}
            onChange={set("email")}
            readOnly={isPending}
            placeholder="jugador@vault.gg"
          />
        </div>
        <div className="field">
          <label htmlFor="contact-msg">MENSAJE</label>
          <textarea
            id="contact-msg"
            name="msg"
            rows={5}
            maxLength={2000}
            value={values.msg}
            onChange={set("msg")}
            readOnly={isPending}
            placeholder="Cuéntanos qué tienes en mente…"
          ></textarea>
        </div>
        {/* Honeypot: invisible para personas; si llega relleno, la acción lo descarta. */}
        <div className="hp-field" aria-hidden="true">
          <label>
            Website
            <input name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>
        <button className="btn xl press" type="submit" disabled={isPending} style={{ width: "100%" }}>
          {isPending ? "▶  TRANSMITIENDO…" : "▶  ENVIAR MENSAJE"}
        </button>
      </>
    );
  }

  return (
    <form
      className={"contact-form" + (shake ? " shake" : "")}
      action={formAction}
      onSubmit={onSubmit}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setShake(false);
      }}
    >
      {content}
    </form>
  );
}

/** Terminal de la plantilla. `error` añade la variante roja `.terminal-error`. */
function Terminal({ variant, children }: { variant: "success" | "error"; children: ReactNode }) {
  return (
    <div className={"terminal-success" + (variant === "error" ? " terminal-error" : "")} role="status">
      <div className="term-bar">
        <span className="dot r"></span>
        <span className="dot y"></span>
        <span className="dot g"></span>
        <span className="term-title">VAULT-OS // TERMINAL</span>
      </div>
      <div className="term-body">
        <div className="line">
          <span className="prompt">vault@arcade:~$</span> ./send_message --to=team
        </div>
        {children}
      </div>
    </div>
  );
}
