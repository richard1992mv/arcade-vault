// Comprueba la conexión con el proyecto de Supabase (Auth y API REST).
// Uso: npm run db:check  (lee las variables de .env.local con node --env-file).
import { createClient } from "@supabase/supabase-js";
const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
];
function fail(message, detail) {
  console.error(`FALLO: ${message}`);
  if (detail !== undefined) {
    console.error(
      typeof detail === "string" ? detail : JSON.stringify(detail, null, 2),
    );
  }
  process.exit(1);
}
// 1. Variables de entorno.
const missing = REQUIRED.filter((name) => !process.env[name]?.trim());
if (missing.length > 0) {
  fail(`falta ${missing.join(" y ")} en .env.local`);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL.trim().replace(/\/+$/, "");
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.trim();
// 2. Auth: GET /auth/v1/health con la cabecera apikey. Espera 200.
let authResponse;
try {
  authResponse = await fetch(`${url}/auth/v1/health`, {
    headers: { apikey: key },
  });
} catch (error) {
  fail(`no se pudo conectar con ${url}/auth/v1/health`, String(error));
}
if (authResponse.status !== 200) {
  fail(
    `Auth respondió ${authResponse.status} en /auth/v1/health`,
    await authResponse.text(),
  );
}
console.log("Auth: 200");
// 3. API REST: consulta una tabla que no existe. Si la API acepta la clave,
//    PostgREST responde con PGRST205 (tabla inexistente), y eso cuenta como
//    éxito. Un 401, una clave inválida o un fallo de red cuentan como fallo.
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { error, status } = await supabase.from("__db_check__").select();
if (!error) {
  fail("la API REST respondió sin error para una tabla que no debería existir");
}
if (error.code !== "PGRST205") {
  fail(`la API REST respondió ${status} con un error inesperado`, error);
}
console.log(`API REST: ${status} ${error.code} (tabla inexistente, esperado)`);
console.log("OK");
