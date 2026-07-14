import type { NextAuthConfig } from "next-auth";

// Edge-safe auth config. Imported by both `proxy.ts` (Edge runtime) and
// `lib/auth.ts` (Node runtime), so it must NOT import Prisma or the Credentials
// `authorize` logic (those are Node-only and live in lib/auth.ts). This file
// only carries the session strategy, the custom sign-in page, and the callbacks
// needed to read the JWT session in middleware.
export const authConfig = {
  // No providers here — the Credentials provider (which needs Prisma) is added
  // in lib/auth.ts. The Edge instance only validates the JWT session.
  providers: [],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    // Runs in the Edge middleware: gate every matched route on a logged-in user.
    authorized({ auth }) {
      if (
        process.env.NODE_ENV === "development" &&
        process.env.SKIP_AUTH === "true"
      ) {
        return true;
      }
      return !!auth?.user;
    },
    // Persist id + role into the JWT, then expose them on the session.
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        // role is attached by the Credentials authorize() in lib/auth.ts
        token.role = (user as { role?: string }).role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
