import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET() {
  try {
    const materials = await prisma.material.findMany({
      where: {
        deleted_at: null,
      },
      include: {
        material_volunteer: {
          include: {
            volunteer: {
              select: {
                id: true,
                name: true
              }
            }
          }
        },
        material_needs: {
          include: {
            inventory: {
              select: {
                id: true,
                name: true,
                current_quantity: true,
                type: true
              }
            }
          }
        }
      },
      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json(materials);
  } catch (error: any) {
    console.error("Error fetching materials:", error);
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
      status, 
      material_link,
      volunteer_id,
      material_needs
    } = body;

    if (!name || !type || !status) {
      return NextResponse.json(
        { error: "Name, Type, and Status are required" },
        { status: 400 }
      );
    }

    const material = await prisma.material.create({
      data: {
        name,
        type,
        status,
        material_link,
        ...(volunteer_id && {
          material_volunteer: {
            create: {
              volunteer_id: volunteer_id
            }
          }
        }),
        ...(material_needs && Array.isArray(material_needs) && material_needs.length > 0 && {
          material_needs: {
            create: material_needs.map((need: any) => ({
              inventory_id: need.inventory_id,
              quantity: parseInt(need.quantity),
              type: need.type
            }))
          }
        })
      },
    });

    return NextResponse.json(material, { status: 201 });
  } catch (error: any) {
    console.error("Error creating material:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
