import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET() {
  try {
    const inventory = await prisma.inventory.findMany({
      orderBy: {
        created_at: "desc",
      },
    });

    return NextResponse.json(inventory);
  } catch (error: any) {
    console.error("Error fetching inventory:", error);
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
      type, 
      reminder_threshold, 
      buy_way, 
      link, 
      location, 
      current_quantity 
    } = body;

    if (!name || !type) {
      return NextResponse.json(
        { error: "Name and Type are required" },
        { status: 400 }
      );
    }

    const inventory = await prisma.inventory.create({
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

    return NextResponse.json(inventory, { status: 201 });
  } catch (error: any) {
    console.error("Error creating inventory:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
