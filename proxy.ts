import { NextRequest, NextResponse } from "next/server";

const publicPaths = new Set([
  "/login",
  "/forgot-password",
  "/reset-password",
  "/401",
  "/403",
  "/404",
  "/500",
]);
const secretQueryPattern = /(token|session|secret|password|credential)/i;

function getSafeReturnTo(request: NextRequest) {
  const query = new URLSearchParams();
  request.nextUrl.searchParams.forEach((value, key) => {
    if (!secretQueryPattern.test(key)) query.append(key, value);
  });
  const search = query.toString();
  return `${request.nextUrl.pathname}${search ? `?${search}` : ""}`;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (publicPaths.has(pathname) || [...publicPaths].some((path) => pathname.startsWith(`${path}/`)))
    return NextResponse.next();

  const httpMode = process.env.NEXT_PUBLIC_AUTH_MODE === "http";
  const cookieName = httpMode ? "laravel_session" : "bms.suez-auth";
  if (request.cookies.get(cookieName)?.value) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("returnTo", getSafeReturnTo(request));
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|.*\\..*).*)"],
};
