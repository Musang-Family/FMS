import prisma from "../lib/db";

async function testMaterials() {
  console.log("Starting Materi API Test...");

  // 1. Create a material
  const newMaterial = await prisma.material.create({
    data: {
      name: "Test Material",
      type: "SCIENCE",
      status: "READY_TO_USE",
      material_link: "https://example.com",
    },
  });
  console.log("Created material:", newMaterial);

  // 2. Fetch all materials
  const allMaterials = await prisma.material.findMany({
    where: { deleted_at: null },
  });
  console.log("All active materials count:", allMaterials.length);

  // 3. Update material
  const updatedMaterial = await prisma.material.update({
    where: { id: newMaterial.id },
    data: { status: "ON_PROGRESS" },
  });
  console.log("Updated material status:", updatedMaterial.status);

  // 4. Soft delete
  await prisma.material.update({
    where: { id: newMaterial.id },
    data: { deleted_at: new Date() },
  });
  console.log("Soft deleted material.");

  // 5. Verify deletion
  const afterDelete = await prisma.material.findFirst({
    where: { id: newMaterial.id, deleted_at: null },
  });
  console.log("Material found after soft delete (should be null):", afterDelete);

  // Cleanup: Hard delete the test record
  await prisma.material.delete({
    where: { id: newMaterial.id },
  });
  console.log("Cleaned up test record.");
}

testMaterials()
  .catch((e) => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
