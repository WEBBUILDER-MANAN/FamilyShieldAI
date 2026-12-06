import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";

/** Builds a client that acts AS the caller (RLS applies) and returns the verified user. */
export async function getUserClient(req: Request): Promise<{ client: SupabaseClient; user: User } | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data, error } = await client.auth.getUser(authHeader.slice(7));
  if (error || !data.user) return null;
  return { client, user: data.user };
}
