import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import prisma from "./db";
import { verifyPassword } from "./password";
import { authConfig } from "./auth.config";

// Node-runtime auth instance: the shared Edge-safe config plus the Credentials
// provider, whose authorize() looks the user up in the database and verifies
// the password. No public sign-up — users are created via User Management.
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const username = credentials?.username as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!username || !password) return null;

        const user = await prisma.user.findFirst({
          where: { username, deleted_at: null },
        });
        if (!user || !verifyPassword(password, user.password)) return null;

        return {
          id: user.id,
          name: user.name ?? user.username,
          email: user.email ?? undefined,
          role: user.role,
        };
      },
    }),
  ],
});
