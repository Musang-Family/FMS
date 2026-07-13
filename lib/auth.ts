import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import prisma from "./db";
import { authConfig } from "./auth.config";

// Node-runtime auth instance: the shared Edge-safe config plus the Prisma
// adapter (which persists users/accounts on sign-in).
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
});
