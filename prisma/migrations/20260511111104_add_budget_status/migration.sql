-- CreateEnum
CREATE TYPE "BudgetStatus" AS ENUM ('DRAFT', 'DONE');

-- AlterTable
ALTER TABLE "budgets" ADD COLUMN     "status" "BudgetStatus" NOT NULL DEFAULT 'DRAFT';
