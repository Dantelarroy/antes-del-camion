import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** null si faltan las variables: la UI usa los datos de lib/mock.ts. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

/** Garantiza una sesión (anónima si no hay otra) y devuelve el id de usuario. */
export async function ensureAnonSession(): Promise<string> {
  if (!supabase) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: signIn, error } = await supabase.auth.signInAnonymously();
  if (error || !signIn.user) {
    throw new Error(`No se pudo iniciar sesión anónima: ${error?.message ?? "sin usuario"}`);
  }
  return signIn.user.id;
}
