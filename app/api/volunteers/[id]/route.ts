import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { 
      name, 
      role, 
      status, 
      attendance 
    } = body;

    const volunteer = await prisma.volunteer.update({
      where: { id },
      data: {
        name,
        role,
        status,
        attendance: attendance !== undefined ? parseInt(attendance) : undefined,
      },
    });

    return NextResponse.json(volunteer);
  } catch (error: any) {
    console.error("Error updating volunteer:", error);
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
    
    // Soft delete
    await prisma.volunteer.update({
      where: { id },
      data: {
        deleted_at: new Date(),
      },
    });

    return NextResponse.json({ message: "Volunteer deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting volunteer:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
