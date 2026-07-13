-- AlterTable
ALTER TABLE "budget_details" ADD COLUMN     "date" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "budgets" ADD COLUMN     "sheet_id" TEXT;

-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "is_child" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "name" TEXT;
