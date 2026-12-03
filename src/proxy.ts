import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Refreshes the session — must be called before any redirect logic
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAuthRoute =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password");
  const isApiRoute = pathname.startsWith("/api/");
  // The landing page is for signed-out visitors; signed-in users go to their Jobs.
  const isLanding = pathname === "/";
  // The feature tour deck is embedded on other sites, so anyone can open it.
  const isTour = pathname === "/tour";

  // Let API routes handle their own auth
  if (isApiRoute || isTour) return supabaseResponse;

  // Redirect unauthenticated users to login
  if (!user && !isAuthRoute && !isLanding) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirectedFrom", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // Redirect authenticated users away from auth pages and the landing page
  if (user && (isAuthRoute || isLanding)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/jobs";
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons|marketing/|manifest.json|sw.js|workbox-.*).*)",
  ],
};
