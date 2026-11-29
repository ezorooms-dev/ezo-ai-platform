import { NextRequest } from "next/server";
import { getSupabaseAdmin } from "./supabase";

export const SUPER_ADMIN_EMAILS = new Set(["ezoroomsindia@gmail.com"]);

export type UserRole = "user" | "owner" | "staff" | "admin";

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  role: UserRole;
  created_at?: string;
}

export function getPortalPathForRole(role: UserRole): string {
  if (role === "admin") return "/admin";
  if (role === "owner" || role === "staff") return "/owner";
  return "/user";
}

export async function authenticateRequest(req: NextRequest): Promise<{
  userId: string;
  email: string | null;
  profile: UserProfile;
} | null> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return null;

  const supabase = getSupabaseAdmin();
  const { data: userData, error } = await supabase.auth.getUser(token);
  if (error || !userData?.user) return null;

  const authUser = userData.user;
  const emailLower = (authUser.email || "").toLowerCase();
  const isSuperAdmin = SUPER_ADMIN_EMAILS.has(emailLower);

  const { data: existing } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  if (existing) {
    if (isSuperAdmin && existing.role !== "admin") {
      const { data: promoted } = await supabase
        .from("user_profiles")
        .update({ role: "admin" })
        .eq("id", authUser.id)
        .select("*")
        .single();
      return {
        userId: authUser.id,
        email: authUser.email ?? null,
        profile: (promoted || { ...existing, role: "admin" }) as UserProfile,
      };
    }
    return {
      userId: authUser.id,
      email: authUser.email ?? null,
      profile: existing as UserProfile,
    };
  }

  const metaRole = authUser.user_metadata?.role;
  const initialRole: UserRole = isSuperAdmin
    ? "admin"
    : metaRole === "owner"
    ? "owner"
    : "user";

  const { data: created } = await supabase
    .from("user_profiles")
    .insert({
      id: authUser.id,
      email: authUser.email ?? null,
      full_name: authUser.user_metadata?.full_name || null,
      phone: authUser.user_metadata?.phone || null,
      role: initialRole,
    })
    .select("*")
    .single();

  return {
    userId: authUser.id,
    email: authUser.email ?? null,
    profile: (created || {
      id: authUser.id,
      email: authUser.email ?? null,
      full_name: authUser.user_metadata?.full_name || null,
      phone: authUser.user_metadata?.phone || null,
      role: initialRole,
    }) as UserProfile,
  };
}
