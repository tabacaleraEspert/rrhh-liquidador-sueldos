-- CreateEnum
CREATE TYPE "BasePresentismo" AS ENUM ('BASICO', 'BASICO_MAS_ANTIGUEDAD');

-- CreateTable
CREATE TABLE "convenio_versiones" (
    "id" TEXT NOT NULL,
    "vigenciaDesde" DATE NOT NULL,
    "divisor" INTEGER NOT NULL DEFAULT 200,
    "porcentajePresentismo" DECIMAL(5,2) NOT NULL,
    "basePresentismo" "BasePresentismo" NOT NULL DEFAULT 'BASICO',
    "cuotaSindical" DECIMAL(5,2) NOT NULL,
    "cuotaSolidaria" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "tramosAntiguedad" JSONB NOT NULL,
    "notas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "convenio_versiones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parametros_previsionales" (
    "id" TEXT NOT NULL,
    "vigenciaDesde" DATE NOT NULL,
    "jubilacionEmpleado" DECIMAL(5,2) NOT NULL,
    "inssjpEmpleado" DECIMAL(5,2) NOT NULL,
    "obraSocialEmpleado" DECIMAL(5,2) NOT NULL,
    "jubilacionPatronal" DECIMAL(5,2) NOT NULL,
    "asignacionesFamiliares" DECIMAL(5,2) NOT NULL,
    "fondoDesempleo" DECIMAL(5,2) NOT NULL,
    "inssjpPatronal" DECIMAL(5,2) NOT NULL,
    "obraSocialPatronal" DECIMAL(5,2) NOT NULL,
    "topeMaximoImponible" DECIMAL(12,2),
    "notas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parametros_previsionales_pkey" PRIMARY KEY ("id")
);
