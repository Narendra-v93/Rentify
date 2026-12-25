-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "furnishing" TEXT NOT NULL DEFAULT 'UNFURNISHED';
