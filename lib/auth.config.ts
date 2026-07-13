import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

// Edge-safe auth config. This is imported by both `middleware.ts` (Edge
// runtime) and `lib/auth.ts` (Node runtime), so it must NOT import Prisma or
// anything Node-only. The Prisma adapter is added on top in `lib/auth.ts`.
export const authConfig = {
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  ],
  // JWT sessions so the middleware can authorize on the Edge runtime without a
  // database round-trip (the Prisma adapter still persists users/accounts).
  session: { strategy: "jwt" },
  callbacks: {
    authorized({ auth }) {
      // Escape hatch for local development without an auth provider configured.
      if (
        process.env.NODE_ENV === "development" &&
        process.env.SKIP_AUTH === "true"
      ) {
        return true;
      }
      // Every route reached by the middleware requires a logged-in user.
      // Public/auth routes are excluded via the middleware `matcher`.
      return !!auth?.user;
    },
  },
} satisfies NextAuthConfig;
