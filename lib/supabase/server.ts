import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
// Cliente de Supabase para Server Components, Server Actions y Route Handlers.
// Crea uno nuevo por petición: nunca lo compartas entre peticiones.
//
// Con Cache Components, `cookies()` hace dinámico lo que lo llama: úsalo
// dentro de <Suspense> y nunca dentro de "use cache".
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Un Server Component no puede escribir cookies. No pasa nada:
            // el proxy (proxy.ts) ya refresca la sesión en cada petición.
          }
        },
      },
    },
  );
}
