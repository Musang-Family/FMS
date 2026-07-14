-- AlterTable
ALTER TABLE "users" ADD COLUMN     "password" TEXT NOT NULL,
ADD COLUMN     "username" TEXT NOT NULL,
ALTER COLUMN "email" DROP NOT NULL;
-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
