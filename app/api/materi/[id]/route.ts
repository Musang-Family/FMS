import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const material = await prisma.material.findUnique({
      where: { id },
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
      }
    });

    if (!material || material.deleted_at !== null) {
      return NextResponse.json(
        { error: "Material not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(material);
  } catch (error: any) {
    console.error("Error fetching material:", error);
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
      type, 
      status, 
      material_link,
      volunteer_id,
      material_needs
    } = body;

    const material = await prisma.material.update({
      where: { id },
      data: {
        name,
        type,
        status,
        material_link,
      },
    });

    if (volunteer_id !== undefined) {
      // Delete existing relations
      await prisma.materialVolunteer.deleteMany({
        where: { material_id: id }
      });
      
      // Create new relation if volunteer_id is provided and not empty
      if (volunteer_id) {
        await prisma.materialVolunteer.create({
          data: {
            material_id: id,
            volunteer_id: volunteer_id
          }
        });
      }
    }

    if (material_needs !== undefined) {
      // Delete existing material needs
      await prisma.materialNeeds.deleteMany({
        where: { material_id: id }
      });

      // Create new material needs if provided
      if (Array.isArray(material_needs) && material_needs.length > 0) {
        await prisma.materialNeeds.createMany({
          data: material_needs.map((need: any) => ({
            material_id: id,
            inventory_id: need.inventory_id,
            quantity: parseInt(need.quantity),
            type: need.type
          }))
        });
      }
    }

    return NextResponse.json(material);
  } catch (error: any) {
    console.error("Error updating material:", error);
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
    await prisma.material.update({
      where: { id },
      data: {
        deleted_at: new Date(),
      },
    });

    return NextResponse.json({ message: "Material deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting material:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
