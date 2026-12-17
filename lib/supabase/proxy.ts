import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
// Refresca la sesión de Supabase Auth en cada petición y devuelve la respuesta
// con las cookies actualizadas. No redirige ni protege rutas.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // Las cookies nuevas van a la petición (para que el render las vea)
          // y a la respuesta (para que el navegador las guarde).
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Cabeceras anti-caché: una respuesta con cookies de sesión no debe
          // quedar en la caché de un CDN.
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );
  // No pongas código entre createServerClient y getClaims(): getClaims()
  // es lo que valida el JWT y, si hace falta, refresca la sesión.
  await supabase.auth.getClaims();
  return response;
}
