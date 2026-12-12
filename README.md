## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```

## Commands

- `npm run dev`: dev server (Turbopack) at http://localhost:3000
- `npm run build`: production build
- `npm run start`: serve the production build
- `npm run lint`: ESLint (flat config: `eslint-config-next` core-web-vitals + typescript)
- `npx tsc --noEmit`: type-check

No test framework is configured yet.
## Variables de entorno

El formulario de contacto de `/acerca` envía correos con [Resend](https://resend.com) desde una Server Action. Copia `.env.example` a `.env.local` (ignorado por git) y rellena:

- `RESEND_API_KEY`: clave de la API de Resend. Solo la lee el servidor.
- `CONTACT_TO_EMAIL`: correo que recibe los mensajes.
- `CONTACT_FROM_EMAIL`: remitente de los correos. Sin dominio verificado, `Arcade Vault <onboarding@resend.dev>`.

Con `onboarding@resend.dev`, Resend solo entrega al correo de tu cuenta de Resend, así que la confirmación a otros usuarios fallará hasta que verifiques un dominio.
