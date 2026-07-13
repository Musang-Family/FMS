import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET() {
  try {
    const volunteers = await prisma.volunteer.findMany({
      where: {
        deleted_at: null,
      },
      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json(volunteers);
  } catch (error: any) {
    console.error("Error fetching volunteers:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { 
      name, 
      role, 
      status, 
      attendance 
    } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      );
    }

    const volunteer = await prisma.volunteer.create({
      data: {
        name,
        role,
        status: status || "ACTIVE",
        attendance: attendance ? parseInt(attendance) : 0,
      },
    });

    return NextResponse.json(volunteer, { status: 201 });
  } catch (error: any) {
    console.error("Error creating volunteer:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
