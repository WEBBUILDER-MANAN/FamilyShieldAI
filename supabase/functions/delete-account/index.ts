import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, errorResponse, json } from "../_shared/cors.ts";
import { getUserClient } from "../_shared/auth.ts";

// Permanently deletes the caller's account. All rows cascade from auth.users → profiles.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);
  const auth = await getUserClient(req);
  if (!auth) return errorResponse("Please sign in again.", 401, "unauthorized");

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== "DELETE") return errorResponse("Confirmation text did not match.");

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  // Remove any retained media first (storage rows do not cascade).
  const { data: files } = await admin.storage.from("scan-media").list(auth.user.id, { limit: 1000 });
  if (files?.length) await admin.storage.from("scan-media").remove(files.map((f) => `${auth.user.id}/${f.name}`));
  // Owned family groups are deleted by cascade; pending requests involving the user cascade too.
  const { error } = await admin.auth.admin.deleteUser(auth.user.id);
  if (error) return errorResponse("Account could not be deleted. Please try again.", 500, "internal");
  return json({ deleted: true });
});
