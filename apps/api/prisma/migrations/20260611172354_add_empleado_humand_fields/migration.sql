-- AlterTable
ALTER TABLE "empleados" ADD COLUMN     "diasVacaciones" INTEGER,
ADD COLUMN     "fechaNacimiento" DATE,
ADD COLUMN     "foto" TEXT,
ADD COLUMN     "humandFields" JSONB,
ADD COLUMN     "humandSegmentations" JSONB,
ADD COLUMN     "jerarquia" TEXT,
ADD COLUMN     "telefono" TEXT;
