import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const claimInitialAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ setupKey: z.string().min(8).max(200) }).parse(input))
  .handler(async ({ data, context }) => {
    const expected = process.env["CAMPUSSWAP_ADMIN_SETUP_KEY"];
    if (!expected || !sameText(data.setupKey, expected)) {
      return { ok: false, message: "That setup key is not correct." };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: claimed, error } = await supabaseAdmin.rpc("claim_initial_admin", { _user_id: context.userId });
    if (error) {
      console.error(error);
      return { ok: false, message: "Could not complete admin setup." };
    }
    return claimed
      ? { ok: true, message: "You are now the CampusSwap administrator." }
      : { ok: false, message: "An administrator already exists. Ask them to grant access." };
  });

export const setStudentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ userId: z.string().uuid(), status: z.enum(["approved", "rejected", "suspended"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Only administrators can do this.");
    if (data.userId === context.userId && data.status !== "approved") throw new Error("You can't change your own access.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("set_student_status", { _user_id: data.userId, _status: data.status });
    if (error) throw new Error("Could not update the student.");
    return { ok: true };
  });
