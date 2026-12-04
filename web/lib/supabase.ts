// Cliente de Supabase compartido para el navegador.
// Se crea al primer uso para que el build no falle si faltan las variables.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  client = createClient(url, anonKey);
  return client;
}

/** Garantiza una sesión (anónima si no hay otra) y devuelve el id de usuario. */
export async function ensureAnonSession(): Promise<string> {
  const supabase = getSupabase();
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: signIn, error } = await supabase.auth.signInAnonymously();
  if (error || !signIn.user) {
    throw new Error(`No se pudo iniciar sesión anónima: ${error?.message ?? "sin usuario"}`);
  }
  return signIn.user.id;
}
