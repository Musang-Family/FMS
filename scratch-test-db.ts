import "dotenv/config";
import prisma from "./lib/db";

async function main() {
  try {
    const result = await prisma.budget.updateMany({
      data: { status: "DRAFT" },
    });
    console.log("Updated budgets count:", result.count);
  } catch (error) {
    console.error("Failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
