import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const location = await prisma.location.findUnique({
      where: { id },
    });

    if (!location) {
      return NextResponse.json(
        { error: "Location not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(location);
  } catch (error: any) {
    console.error("Error fetching location:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { 
      name, 
      maps_url, 
      children_min, 
      children_max 
    } = body;

    const location = await prisma.location.update({
      where: { id },
      data: {
        name,
        maps_url,
        children_min: children_min ? parseInt(children_min.toString()) : null,
        children_max: children_max ? parseInt(children_max.toString()) : null,
      },
    });

    return NextResponse.json(location);
  } catch (error: any) {
    console.error("Error updating location:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Check if location exists
    const location = await prisma.location.findUnique({
      where: { id },
    });

    if (!location) {
      return NextResponse.json(
        { error: "Location not found" },
        { status: 404 }
      );
    }

    // Hard delete for now, or soft delete if preferred
    // The schema has deleted_at, so let's do soft delete
    await prisma.location.update({
      where: { id },
      data: { deleted_at: new Date() },
    });

    return NextResponse.json({ message: "Location deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting location:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
