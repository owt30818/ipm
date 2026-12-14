import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";

export async function middleware(request: NextRequest) {
  // Keep every write until we know whether the final response is a redirect.
  const cookiesToSet: Parameters<SetAllCookies>[0] = [];
  const headers = new Headers();

  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookies, cacheHeaders) {
          cookies.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          cookiesToSet.push(...cookies);
          Object.entries(cacheHeaders).forEach(([key, value]) =>
            headers.set(key, value)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 보호된 경로 체크
  const protectedPaths = ["/dashboard", "/allocate", "/settings"];
  const isProtectedPath = protectedPaths.some((path) =>
    request.nextUrl.pathname.startsWith(path)
  );

  // 이미 로그인된 사용자가 auth 페이지 접근 시 리다이렉트
  const authPaths = ["/login"];
  const isAuthPath = authPaths.some((path) =>
    request.nextUrl.pathname.startsWith(path)
  );

  let response: NextResponse;
  if (isProtectedPath && !user) {
    response = NextResponse.redirect(new URL("/login", request.url), { headers });
  } else if (isAuthPath && user) {
    response = NextResponse.redirect(new URL("/dashboard", request.url), { headers });
  } else {
    response = NextResponse.next({ request: { headers: request.headers }, headers });
  }

  cookiesToSet.forEach(({ name, value, options }) =>
    response.cookies.set(name, value, options)
  );
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
