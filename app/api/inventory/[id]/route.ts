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
      type, 
      reminder_threshold, 
      buy_way, 
      link, 
      location, 
      current_quantity 
    } = body;

    const inventory = await prisma.inventory.update({
      where: { id },
      data: {
        name,
        type,
        reminder_threshold: reminder_threshold ? parseInt(reminder_threshold) : null,
        buy_way,
        link,
        location,
        current_quantity: current_quantity ? parseInt(current_quantity) : 0,
      },
    });

    return NextResponse.json(inventory);
  } catch (error: any) {
    console.error("Error updating inventory:", error);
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
    await prisma.inventory.delete({
      where: { id },
    });
    return NextResponse.json({ message: "Item deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting inventory:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
