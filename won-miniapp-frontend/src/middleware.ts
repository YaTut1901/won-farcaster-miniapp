import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/best-friends")
      || pathname.startsWith("/api/opengraph-image")
      || pathname.startsWith("/api/users")
      || pathname.startsWith("/api/send-notification")
      || pathname.startsWith("/api/webhook")
      || pathname.startsWith("/share")) {
    return new NextResponse("Not Found", { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/share/:path*"],
};