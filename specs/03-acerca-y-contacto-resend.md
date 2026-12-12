# SPEC 03 — Página «Acerca de» y formulario de contacto con Resend

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-12
> **Objetivo:** Portar `about.jsx` de `references/templates/home-about/` a `/acerca`, con su enlace en el menú, y hacer que el formulario de contacto envíe un correo real con Resend mediante una Server Action.

---

## Por qué existe esta spec

La SPEC 02 portó el Home y dejó fuera la página «Acerca de», su formulario y su enlace en el menú. En la plantilla, el formulario solo simula el envío en el cliente. Esta spec porta la página tal cual y conecta el formulario a Resend. Eso introduce lo primero del proyecto que corre en el servidor con secretos: una Server Action y variables de entorno.

La referencia es el código fuente `about.jsx`, `nav.jsx` y `styles.css` de esa carpeta. `arcade-vault-standalone.html` solo sirve para verlo en el navegador.

---

## Alcance

**Entra:**

- Nueva ruta `/acerca` con el mismo marcado, las mismas clases CSS y el mismo copy que `about.jsx`:
  1. Hero: kicker «▸ ACERCA DE», título «ACERCA DE ARCADE VAULT», párrafo de misión y 3 tarjetas `.highlight` (HEART magenta, BROWSER cian, PLANT verde) con sus iconos pixel SVG.
  2. Divisor `.about-divider.reveal` con 24 píxeles parpadeantes.
  3. Sección `.about-contact.reveal`: kicker «▸ CONTACTO», título «CONTÁCTANOS», subtítulo, 3 tips con LED y el formulario.
- Formulario con NOMBRE, CORREO ELECTRÓNICO y MENSAJE, placeholders `px_kai`, `jugador@vault.gg` y «Cuéntanos qué tienes en mente…», y el botón «▶  ENVIAR MENSAJE».
- Validación en cliente igual que la plantilla: si algún campo está vacío tras `trim`, el formulario sacude (`.shake`, 400 ms) y no envía. El `type="email"` del navegador se mantiene.
- Envío con una Server Action que valida en servidor y llama a Resend.
- Estado «enviando»: el botón pasa a «▶  TRANSMITIENDO…» deshabilitado y los campos quedan `readOnly`.
- Estado de éxito: la terminal `.terminal-success` de la plantilla, con «GRACIAS, <NOMBRE>.» y el botón «ENVIAR OTRO MENSAJE», que vacía el formulario.
- Estado de error: la misma terminal en variante roja (`.terminal-error`), con el botón «REINTENTAR», que vuelve al formulario con los datos conservados.
- Correo al dueño del sitio, con destinatario `CONTACT_TO_EMAIL` y `replyTo` igual al correo del usuario.
- Correo de confirmación al usuario, con acuse de recibo y copia de su mensaje.
- Honeypot anti-spam: un campo oculto `website`. Si llega relleno, la acción responde éxito sin enviar nada.
- Enlace «Acerca de» (`/acerca`) en la nav de escritorio y en el panel móvil, tras «Salón de la Fama». Está activo en `/acerca`.
- Animación `.reveal` en `/acerca`, reutilizando `components/home/reveal.tsx`.
- Estilos de la página portados desde `references/templates/home-about/styles.css` a `app/globals.css`, más la variante `.terminal-error` y la clase del honeypot.
- Dependencia `resend` y archivo `.env.example` con las variables sin valores reales.

**Fuera de alcance (para specs futuras):**

- Verificar un dominio propio en Resend. Hasta entonces se usa `onboarding@resend.dev`.
- Rate limiting por IP, CAPTCHA o Turnstile.
- Plantillas con React Email o HTML con estilos arcade.
- Guardar los mensajes en una base de datos o mostrarlos en un panel.
- Rellenar el formulario con los datos de `av_user`.
- Enlace a `/acerca` en el footer o desde el Home.
- Adaptar animaciones a `prefers-reduced-motion`.
- Terminal con líneas que aparecen una a una.
- Tests automatizados.

---

## Modelo de datos

Estado que devuelve la Server Action, en `app/acerca/actions.ts`:

```ts
export type ContactState =
  | { status: "idle" }
  | { status: "invalid" }               // la validación del servidor falló → shake
  | { status: "sent"; name: string }    // nombre tal como lo escribió, para «GRACIAS, …»
  | { status: "error" };                // falta configuración o Resend devolvió error
```

Campos del `FormData`:

| Nombre | Regla en servidor |
| --- | --- |
| `name` | Obligatorio tras `trim`, máximo 60 caracteres |
| `email` | Obligatorio tras `trim`, máximo 254 caracteres, regex simple `^[^\s@]+@[^\s@]+\.[^\s@]+$` |
| `msg` | Obligatorio tras `trim`, máximo 2000 caracteres |
| `website` | Honeypot. Debe llegar vacío |

Los inputs llevan `maxLength` con los mismos límites.

Variables de entorno, en `.env.local` (ignorado por git por la regla `.env*`):

```bash
RESEND_API_KEY=re_xxx                                  # clave de la API de Resend
CONTACT_TO_EMAIL=                                      # destinatario de los mensajes (el correo del dueño)
CONTACT_FROM_EMAIL="Arcade Vault <onboarding@resend.dev>"  # remitente de ambos correos
```

`.env.example` (sí se commitea) lista las tres variables con valores de ejemplo, nunca reales. El correo real del destinatario no aparece en ningún archivo versionado.

Correos que se envían:

| Correo | `from` | `to` | `replyTo` | `subject` | Cuerpo |
| --- | --- | --- | --- | --- | --- |
| Al dueño | `CONTACT_FROM_EMAIL` | `CONTACT_TO_EMAIL` | correo del usuario | `[Arcade Vault] Mensaje de <nombre>` | Nombre, correo y mensaje |
| Confirmación | `CONTACT_FROM_EMAIL` | correo del usuario | `CONTACT_TO_EMAIL` | `ARCADE VAULT · Mensaje recibido` | Saludo con su nombre, «Te responderemos en 24-48h» y copia del mensaje |

Ambos se envían con `text` y `html`. En el `html`, todo valor del usuario se escapa (`& < > " '`) y los saltos de línea del mensaje pasan a `<br>`.

No hay persistencia nueva. No se toca `av_user` ni `av_scores`.

---

## Arquitectura

- `app/acerca/page.tsx` es un Server Component estático. Compone hero, divisor y sección de contacto, y entra en el shell prerenderizado. Monta `<Reveal scope=".about" />` y `<ContactForm />`.
- `components/home/reveal.tsx` recibe una prop opcional `scope` (por defecto `".home"`). El selector pasa a ser `` `${scope} .reveal:not(.in)` ``. El Home no cambia de comportamiento.
- `components/about/contact-form.tsx` (`"use client"`) tiene dos capas:
  - `ContactForm` guarda los valores controlados (`name`, `email`, `msg`) y un contador `attempt`. Renderiza `<ContactFormInner key={attempt} … />`.
  - `ContactFormInner` usa `useActionState(sendContactMessage, { status: "idle" })`. Según `state.status` muestra el formulario, la terminal de éxito o la de error. `isPending` controla el botón y el `readOnly`.
  - «ENVIAR OTRO MENSAJE» vacía los valores e incrementa `attempt`. «REINTENTAR» solo incrementa `attempt`, así que los datos se conservan. Cambiar la `key` reinicia el estado de `useActionState`.
  - El `onSubmit` comprueba campos vacíos y, si hay alguno, llama a `preventDefault()` y activa el shake. Cuando la acción devuelve `invalid`, también se activa el shake.
- `app/acerca/actions.ts` (`"use server"`) exporta `sendContactMessage(prev, formData)`. Orden:
  1. Si `website` tiene contenido, devuelve `{ status: "sent", name }` sin enviar nada.
  2. Valida los campos. Si falla, devuelve `{ status: "invalid" }`.
  3. Si falta alguna variable de entorno, hace `console.error` y devuelve `{ status: "error" }`.
  4. Envía el correo al dueño. Si Resend devuelve `error` o lanza, hace `console.error` y devuelve `{ status: "error" }`.
  5. Envía la confirmación al usuario. Si falla, solo hace `console.error`.
  6. Devuelve `{ status: "sent", name }`.
- `lib/contact-email.ts` contiene funciones puras: validación, `escapeHtml` y los constructores de `subject`, `text` y `html` de ambos correos. No importa `resend`.
- El cliente de Resend se crea dentro de la acción con `new Resend(process.env.RESEND_API_KEY)`. La clave nunca llega al cliente porque la variable no lleva prefijo `NEXT_PUBLIC_`.
- Antes de escribir código, consultar en `node_modules/next/dist/docs/`: `app/getting-started/mutating-data.md`, `app/guides/forms.md`, `app/api-reference/directives/use-server.md` y `app/guides/environment-variables.md`. Revisar también la firma de `resend.emails.send` en el SDK instalado (`replyTo`, forma `{ data, error }`).
- No se exporta `runtime` en ningún segmento.

Archivos que aparecen o cambian:

| Archivo | Tipo | Contenido |
| --- | --- | --- |
| `package.json` / `package-lock.json` | cambia | Dependencia `resend` |
| `.env.example` | nuevo | `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` con valores de ejemplo |
| `.gitignore` | cambia | Excepción `!.env.example` para que se pueda commitear |
| `app/acerca/page.tsx` | nuevo | Hero, highlights, divisor y sección de contacto |
| `app/acerca/actions.ts` | nuevo, servidor | `ContactState` y `sendContactMessage` |
| `lib/contact-email.ts` | nuevo | Validación, escape y contenido de los dos correos |
| `components/about/highlight-icon.tsx` | nuevo | Iconos pixel HEART, BROWSER y PLANT |
| `components/about/contact-form.tsx` | nuevo, cliente | Formulario, terminal de éxito y terminal de error |
| `components/home/reveal.tsx` | cambia | Prop opcional `scope` |
| `components/nav.tsx` | cambia | Enlace «Acerca de» y sección `"acerca"` en `sectionFor` |
| `app/globals.css` | cambia | Clases de About, `.terminal-error`, `.hp-field` |

---

## Plan de implementación

1. Portar a `app/globals.css` las clases de la sección `ABOUT PAGE` de `references/templates/home-about/styles.css`: `.about*`, `.highlight*`, `.div-*`, `@keyframes pxblink`, `.contact-*`, `@keyframes shake`, `.btn.press`, `.terminal-success` y `.term-*`. Solo selectores que no existen todavía. Añadir `.terminal-error` (borde y sombra `--magenta`, `.term-body .line.error` en `--magenta`) y `.hp-field` (fuera de pantalla con `position: absolute; left: -9999px`). Verificación: `npm run build` compila y las otras pantallas no cambian.
2. Añadir la prop `scope` a `components/home/reveal.tsx`. Crear `components/about/highlight-icon.tsx` y `app/acerca/page.tsx` con hero, highlights, divisor y la columna `.contact-intro`. Por ahora sin formulario. Verificación: `/acerca` muestra el título, 3 highlights y el divisor, y el divisor aparece al hacer scroll. `/home` sigue revelando sus secciones.
3. Actualizar `components/nav.tsx`: «Acerca de» en escritorio y panel móvil, y `sectionFor` devuelve `"acerca"` en `/acerca`. Verificación: el enlace navega a `/acerca` y queda activo allí.
4. Crear `components/about/contact-form.tsx` con la validación en cliente, el shake y el honeypot, y montarlo en la página. Crear `app/acerca/actions.ts` con una acción provisional que valida y devuelve `sent` sin enviar. Verificación: con campos vacíos el formulario sacude, y con los tres rellenos aparece la terminal con «GRACIAS, <NOMBRE>.». «ENVIAR OTRO MENSAJE» vacía el formulario.
5. Instalar `resend`. Crear `.env.example`, añadir `!.env.example` a `.gitignore` y documentar `.env.local`. Crear `lib/contact-email.ts` con validación, `escapeHtml` y el contenido de los dos correos. Verificación: `npx tsc --noEmit` sin errores, y `git status` muestra `.env.example` pero no `.env.local`.
6. Completar `sendContactMessage`: honeypot, validación de servidor, comprobación de variables, envío al dueño y confirmación al usuario. Añadir la terminal de error y «REINTENTAR» en el cliente, y el estado «TRANSMITIENDO…». Verificación: con `.env.local` válido llegan los dos correos, y sin `RESEND_API_KEY` aparece la terminal roja.
7. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle. Confirmar que `AGENTS.md` está incluido en el trabajo si `next dev` lo reescribió.

---

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `/acerca` muestra «▸ ACERCA DE», el título «ACERCA DE ARCADE VAULT» y el párrafo de misión de la plantilla.
- [ ] `/acerca` muestra 3 highlights: «HECHO CON ❤️ PARA JUGADORES» (magenta), «JUEGOS EN HTML — CORREN EN CUALQUIER NAVEGADOR» (cian) y «PROYECTO EN CONSTANTE CRECIMIENTO» (verde), cada uno con su icono SVG.
- [ ] El divisor tiene exactamente 24 píxeles.
- [ ] La sección de contacto muestra «CONTÁCTANOS» y los tips «RESPUESTA EN 24-48H», «SUGERENCIAS BIENVENIDAS» y «SIN SPAM, JAMÁS».
- [ ] El divisor y la sección de contacto empiezan ocultos y se hacen visibles al entrar en pantalla.
- [ ] Al volver a `/acerca` desde otra ruta, las secciones ya reveladas siguen visibles.
- [ ] `/home` sigue revelando sus secciones `.reveal` al hacer scroll.
- [ ] Pulsar «▶  ENVIAR MENSAJE» con algún campo vacío o solo con espacios sacude el formulario y no envía ninguna petición.
- [ ] Mientras se envía, el botón muestra «▶  TRANSMITIENDO…» y está deshabilitado.
- [ ] Con `.env.local` válido, enviar el formulario muestra la terminal verde con «GRACIAS, <NOMBRE EN MAYÚSCULAS>.».
- [ ] Con `.env.local` válido, llega a `CONTACT_TO_EMAIL` un correo con asunto `[Arcade Vault] Mensaje de <nombre>`, y responderlo apunta al correo del usuario.
- [ ] Con `.env.local` válido y el correo del usuario permitido por Resend, el usuario recibe «ARCADE VAULT · Mensaje recibido» con una copia de su mensaje.
- [ ] Un mensaje con `<b>hola</b>` llega en el HTML como texto literal, no en negrita.
- [ ] «ENVIAR OTRO MENSAJE» vuelve al formulario con los tres campos vacíos.
- [ ] Sin `RESEND_API_KEY`, enviar el formulario muestra la terminal roja y no la verde.
- [ ] «REINTENTAR» vuelve al formulario con nombre, correo y mensaje conservados.
- [ ] Si la confirmación al usuario falla y el correo al dueño llega, el usuario ve la terminal verde.
- [ ] Un envío con el campo `website` relleno muestra la terminal verde y no envía ningún correo.
- [ ] Un envío que salta la validación del cliente con un mensaje de más de 2000 caracteres sacude el formulario y no envía correo.
- [ ] `RESEND_API_KEY` no aparece en ningún archivo servido al navegador.
- [ ] `git status` no muestra `.env.local`, y ningún archivo versionado contiene el correo real del destinatario.
- [ ] La nav de escritorio y el panel móvil muestran «Inicio», «Biblioteca», «Salón de la Fama» y «Acerca de», en ese orden.
- [ ] «Acerca de» está activo en `/acerca` y en ninguna otra ruta.
- [ ] En un viewport de 375 px, `/acerca` no tiene scroll horizontal.
- [ ] La consola del navegador no muestra errores ni avisos de hidratación en `/acerca`.

---

## Decisiones

- **Sí:** ruta `/acerca`. Corta y en español, coherente con `/salon` y `/acceso`. Decisión del usuario.
- **Sí:** Server Action con `useActionState`. No hay endpoint público y la clave nunca sale del servidor. Decisión del usuario.
- **No:** Route Handler `POST /api/contacto`. Más código y un endpoint expuesto que nadie más usa.
- **Sí:** destinatario, remitente y clave en `.env.local`. El repo está en GitHub y el correo del dueño no debe quedar en el historial. Decisión del usuario.
- **No:** destinatario como constante en el código. Lo haría público.
- **Sí:** `.env.example` versionado con valores de ejemplo, con la excepción `!.env.example` en `.gitignore`. Documenta qué variables hacen falta.
- **Sí:** validación manual con límites (60 / 254 / 2000). Sin dependencias nuevas. Decisión del usuario.
- **No:** Zod. Una dependencia para cuatro campos.
- **Sí:** honeypot `website` que responde éxito sin enviar. Cero fricción para personas y el bot no sabe que fue descartado. Decisión del usuario.
- **No:** rate limit en memoria. No es fiable con varias instancias y añade código.
- **Sí:** correos en texto y HTML simple, con escape de todo valor del usuario. Decisión del usuario.
- **No:** React Email. Más dependencias para dos correos sencillos.
- **Sí:** `replyTo` con el correo del usuario en el correo al dueño. Responder desde Gmail le contesta directamente.
- **Sí:** correo de confirmación al usuario con acuse y copia del mensaje. Decisión del usuario.
- **Sí:** si la confirmación falla, el usuario ve éxito y el fallo solo se registra en el servidor. El mensaje al dueño ya llegó, y reintentar lo duplicaría. Decisión del usuario.
- **Sí:** remitente en `CONTACT_FROM_EMAIL`, hoy `onboarding@resend.dev`. Al verificar un dominio solo cambia la variable. Decisión del usuario.
- **Sí:** terminal roja con «REINTENTAR» para los errores de envío. Mantiene el lenguaje visual de la plantilla. Decisión del usuario.
- **Sí:** estado «enviando» con el botón deshabilitado y campos `readOnly`. Evita envíos dobles. Decisión del usuario.
- **No:** terminal con líneas progresivas. Más lógica de animación sin aportar información.
- **Sí:** reiniciar `useActionState` cambiando la `key` del componente interno. Es la forma de volver al estado `idle` sin un reset propio.
- **Sí:** un error de validación del servidor sacude el formulario, igual que el del cliente. No hace falta un mensaje nuevo porque solo ocurre si se salta el cliente.
- **No:** rellenar el formulario con `av_user`. El usuario mock no tiene correo real. Decisión del usuario.
- **Sí:** «Acerca de» en nav y panel móvil, igual que `nav.jsx`. Decisión del usuario.
- **No:** enlace en el footer. No está en la plantilla.
- **Sí:** reutilizar `Reveal` con una prop `scope` en lugar de duplicarlo.
- **Sí:** página como Server Component estático con una isla cliente para el formulario. Todo el contenido entra en el shell prerenderizado.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Con `onboarding@resend.dev`, Resend solo entrega al correo de la cuenta de Resend. La confirmación a otros usuarios falla | Aceptado hasta verificar un dominio. El fallo no afecta a lo que ve el usuario y queda en el log del servidor. |
| Variables de entorno ausentes en producción | La acción las comprueba antes de enviar, registra cuál falta y muestra la terminal roja. |
| Inyección de HTML en el correo | `escapeHtml` sobre todo valor del usuario antes de construir el `html`. |
| Inyección de cabeceras con el nombre en el asunto | El nombre se limita a 60 caracteres y se le quitan `\r` y `\n` antes de usarlo en `subject`. |
| Bots que agotan la cuota gratuita de Resend | Honeypot. Si no basta, rate limit o CAPTCHA en otra spec. |
| Con `<Activity>`, el formulario conserva su estado al salir y volver a `/acerca` | Aceptado. Volver y encontrar el mensaje escrito o la terminal de éxito es el comportamiento esperado. |
| El reset automático de formularios de React 19 tras una acción vacía los campos | Los inputs son controlados desde `ContactForm`, así que el valor lo marca el estado y no el DOM. |
| Diferencias de API en Next.js 16.5 o en el SDK de Resend | Consultar las guías citadas en Arquitectura y los tipos del paquete `resend` instalado antes de escribir código. |

---

## Lo que **no** entra en esta spec

- Verificación de un dominio propio en Resend.
- Rate limiting, CAPTCHA o Turnstile.
- React Email o correos con estilos arcade.
- Guardar mensajes o un panel para leerlos.
- Prellenar el formulario con `av_user`.
- Enlace a `/acerca` en el footer o en el Home.
- Soporte de `prefers-reduced-motion`.
- Tests automatizados.

Cada uno de estos puntos, si llega, irá en su propia spec.
