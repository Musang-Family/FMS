import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import "dotenv/config";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  try {
    const locations = await prisma.location.findMany({ take: 5 });
    const materials = await prisma.material.findMany({ take: 5 });
    const inventories = await prisma.inventory.findMany({ take: 5 });
    const budgets = await prisma.budget.findMany({ take: 5 });
    const expenses = await prisma.expense.findMany({ take: 5 });

    console.log("Locations:", locations);
    console.log("Materials:", materials);
    console.log("Inventories:", inventories);
    console.log("Budgets:", budgets);
    console.log("Expenses:", expenses);
  } catch (err) {
    console.error("Error querying database:", err);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
