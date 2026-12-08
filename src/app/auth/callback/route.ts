import { NextResponse } from "next/server";
import { getDashboardPathForRole, sanitizeRedirectPath } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { ensureStudentProfileFromAuthUser } from "@/services/auth.service";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const rawNext = requestUrl.searchParams.get("next");
  const nextPath = sanitizeRedirectPath(rawNext, "/student/profile");
  const origin = requestUrl.origin;

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_auth_code`);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  let profile = null;
  try {
    profile = await ensureStudentProfileFromAuthUser(supabase, data.user);
  } catch {
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    return NextResponse.redirect(`${origin}/login?error=registration_conflict`);
  }

  if (nextPath === "/reset-password") {
    return NextResponse.redirect(`${origin}/reset-password`);
  }

  const target = rawNext
    ? nextPath
    : profile
      ? getDashboardPathForRole(profile.role)
      : "/student/profile";
  return NextResponse.redirect(`${origin}${target}`);
}
