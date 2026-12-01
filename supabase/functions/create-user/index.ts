import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Le nom d'utilisateur sert de partie locale d'un e-mail interne :
// on n'autorise que des caractères sûrs pour éviter les rejets de GoTrue.
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{1,31}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

  const userClient = createClient(SUPABASE_URL, ANON, {
    global: { headers: { Authorization: authHeader } },
  });

  const token = authHeader.replace("Bearer ", "");
  const { data: claims, error: claimsErr } = await userClient.auth.getClaims(token);
  if (claimsErr || !claims?.claims?.sub) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(SUPABASE_URL, SERVICE);
  const { data: callerProfile } = await admin
    .from("profiles")
    .select("role,is_active")
    .eq("id", claims.claims.sub)
    .maybeSingle();

  if (!callerProfile || callerProfile.role !== "ADMIN" || !callerProfile.is_active) {
    return json({ error: "Forbidden: admin only" }, 403);
  }

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const full_name = String(body.full_name ?? "").trim();
  const roleInput = String(body.role ?? "CLIENT").trim().toUpperCase() || "CLIENT";

  if (!USERNAME_RE.test(username)) {
    return json({ error: "Nom d'utilisateur invalide (2–32 caractères : lettres, chiffres, . _ -)" }, 400);
  }
  if (password.length < 6) {
    return json({ error: "Mot de passe : 6 caractères minimum" }, 400);
  }

  // Rôles valides = contenu réel de l'enum public.user_role.
  // Sans ce contrôle, un rôle inconnu fait échouer le trigger et GoTrue ne
  // renvoie que « Database error creating new user ».
  const { data: rolesData, error: rolesErr } = await admin.rpc("list_user_roles");
  if (rolesErr) {
    return json({ error: `Impossible de lire les rôles: ${rolesErr.message}` }, 500);
  }
  const roles = Array.isArray(rolesData) ? (rolesData as string[]) : [];
  if (!roles.includes(roleInput)) {
    return json({
      error: `Rôle inconnu: ${roleInput}. Valeurs possibles: ${roles.join(", ")}`,
    }, 400);
  }
  const role = roleInput;

  const email = `${username}@ercmsa.internal`;

  // Un profil portant déjà ce nom d'utilisateur ferait échouer l'INSERT du trigger.
  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (existing) {
    return json({ error: `Nom d'utilisateur déjà utilisé: ${username}` }, 409);
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, full_name, role },
  });

  if (createErr) {
    // GoTrue masque la cause réelle : on renvoie au minimum code + message.
    const code = (createErr as { code?: string }).code;
    if (code === "email_exists" || /already|existe/i.test(createErr.message)) {
      return json({ error: `Un compte existe déjà avec l'e-mail interne ${email}` }, 409);
    }
    console.error("createUser failed", { code, message: createErr.message, email });
    return json({ error: createErr.message, code }, 400);
  }

  // Le trigger crée normalement la ligne profil ; si la migration
  // 20261130130000 n'est pas encore appliquée (trigger neutralisé),
  // on la crée ici avec la service role.
  const { error: profileErr } = await admin.from("profiles").upsert(
    { id: created.user!.id, username, full_name, role },
    { onConflict: "id" },
  );

  if (profileErr) {
    // On ne laisse pas un utilisateur auth sans profil.
    await admin.auth.admin.deleteUser(created.user!.id);
    console.error("profile upsert failed", { message: profileErr.message, id: created.user!.id });
    return json({ error: `Profil non créé (${profileErr.message}) — compte annulé` }, 500);
  }

  return json({ ok: true, user_id: created.user!.id });
});
