-- AlterTable
ALTER TABLE "budget_details" ADD COLUMN     "location_id" TEXT;

-- AddForeignKey
ALTER TABLE "budget_details" ADD CONSTRAINT "budget_details_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
