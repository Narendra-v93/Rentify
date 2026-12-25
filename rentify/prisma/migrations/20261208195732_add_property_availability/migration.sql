-- CreateEnum
CREATE TYPE "PropertyAvailability" AS ENUM ('AVAILABLE', 'BOOKED', 'RENTED');

-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "availability" "PropertyAvailability" NOT NULL DEFAULT 'AVAILABLE';
