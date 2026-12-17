import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
// Cliente de Supabase para Client Components. La sesión vive en cookies,
// así que el servidor (proxy, Server Components) ve la misma sesión.
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
