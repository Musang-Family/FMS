import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/lib/auth";
import { hashPassword } from "@/lib/password";

// Fields safe to return to the client (never expose `password`).
const publicSelect = {
  id: true,
  username: true,
  email: true,
  name: true,
  role: true,
  created_at: true,
} as const;

// GET: list users. Available to any logged-in user (used e.g. for task
// assignment). Password is never included.
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const users = await prisma.user.findMany({
      where: { deleted_at: null },
      orderBy: { name: "asc" },
      select: publicSelect,
    });

    return NextResponse.json(users);
  } catch (error: any) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}

// POST: create a user. Admin only. No public sign-up.
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (session?.user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const username = (body.username ?? "").trim();
    const password = body.password ?? "";
    const name = (body.name ?? "").trim() || null;
    const email = (body.email ?? "").trim() || null;
    const role = body.role === "ADMIN" ? "ADMIN" : "OFFICER";

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({ where: { username } });
    if (existing) {
      return NextResponse.json(
        { error: "Username already exists" },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: { username, password: hashPassword(password), name, email, role },
      select: publicSelect,
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error: any) {
    console.error("Error creating user:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
