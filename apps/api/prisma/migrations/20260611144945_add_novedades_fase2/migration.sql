-- CreateEnum
CREATE TYPE "TipoPeriodo" AS ENUM ('MENSUAL', 'SAC_JUNIO', 'SAC_DICIEMBRE');

-- CreateEnum
CREATE TYPE "TipoNovedad" AS ENUM ('HORA_EXTRA_50', 'HORA_EXTRA_100', 'ADELANTO', 'EMBARGO', 'SUSPENSION', 'AUSENCIA_INJUSTIFICADA', 'VACACIONES', 'LICENCIA_MEDICA', 'LICENCIA_ESPECIAL', 'OTRO');

-- CreateEnum
CREATE TYPE "OrigenNovedad" AS ENUM ('MANUAL', 'HUMAND');

-- AlterTable
ALTER TABLE "liquidaciones" ADD COLUMN     "snapshotConvenio" JSONB,
ADD COLUMN     "snapshotEscala" JSONB,
ADD COLUMN     "snapshotParametros" JSONB,
ADD COLUMN     "totalContribPatronal" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "periodos_liquidacion" ADD COLUMN     "novedadesHumandSyncedAt" TIMESTAMP(3),
ADD COLUMN     "tipo" "TipoPeriodo" NOT NULL DEFAULT 'MENSUAL';

-- CreateTable
CREATE TABLE "novedades" (
    "id" TEXT NOT NULL,
    "periodoId" TEXT NOT NULL,
    "empleadoId" TEXT NOT NULL,
    "tipo" "TipoNovedad" NOT NULL,
    "descripcion" TEXT,
    "cantidad" DECIMAL(10,4),
    "importe" DECIMAL(12,2),
    "origen" "OrigenNovedad" NOT NULL DEFAULT 'MANUAL',
    "referencia" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "novedades_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "novedades" ADD CONSTRAINT "novedades_periodoId_fkey" FOREIGN KEY ("periodoId") REFERENCES "periodos_liquidacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "novedades" ADD CONSTRAINT "novedades_empleadoId_fkey" FOREIGN KEY ("empleadoId") REFERENCES "empleados"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
