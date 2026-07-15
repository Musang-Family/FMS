import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

// Next.js 16 "proxy" convention (formerly `middleware`). Uses only the
// Edge-safe config (no Prisma). The `authorized` callback in authConfig gates
// every matched route; unauthenticated users are redirected to sign in.
const { auth } = NextAuth(authConfig);

export default auth;

export const config = {
  // Protect everything except NextAuth's own endpoints, the cron fallback
  // (guarded by CRON_SECRET), and static assets.
  matcher: [
    "/((?!login|api/auth|api/cron|api/version|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp)$).*)",
  ],
};
