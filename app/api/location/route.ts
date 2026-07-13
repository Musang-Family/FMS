import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET() {
  try {
    const locations = await prisma.location.findMany({
      where: {
        deleted_at: null,
      },
      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json(locations);
  } catch (error: any) {
    console.error("Error fetching locations:", error);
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
      maps_url, 
      children_min, 
      children_max 
    } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      );
    }

    const location = await prisma.location.create({
      data: {
        name,
        maps_url,
        children_min: children_min ? parseInt(children_min) : null,
        children_max: children_max ? parseInt(children_max) : null,
      },
    });

    return NextResponse.json(location, { status: 201 });
  } catch (error: any) {
    console.error("Error creating location:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
