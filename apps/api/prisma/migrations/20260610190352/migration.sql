-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('ADMIN', 'RRHH', 'CONSULTA');

-- CreateEnum
CREATE TYPE "TipoFeriado" AS ENUM ('NACIONAL', 'PROVINCIAL', 'NO_LABORABLE');

-- CreateEnum
CREATE TYPE "EstadoPeriodo" AS ENUM ('BORRADOR', 'EN_PROCESO', 'CERRADO', 'EXPORTADO');

-- CreateEnum
CREATE TYPE "EstadoLiquidacion" AS ENUM ('BORRADOR', 'CALCULADO', 'CERRADO');

-- CreateEnum
CREATE TYPE "TipoConcepto" AS ENUM ('HABER', 'DEDUCCION', 'INFORMATIVO');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL DEFAULT 'CONSULTA',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalas_salariales" (
    "id" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "vigenciaDesde" TIMESTAMP(3) NOT NULL,
    "vigenciaHasta" TIMESTAMP(3),
    "salarioBasico" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "escalas_salariales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feriados" (
    "id" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" "TipoFeriado" NOT NULL DEFAULT 'NACIONAL',

    CONSTRAINT "feriados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "config_liquidacion" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "valor" TEXT NOT NULL,

    CONSTRAINT "config_liquidacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "empleados" (
    "id" TEXT NOT NULL,
    "legajo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "apellido" TEXT NOT NULL,
    "dni" TEXT NOT NULL,
    "cuil" TEXT,
    "email" TEXT,
    "fechaIngreso" DATE NOT NULL,
    "fechaEgreso" DATE,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "categoriaId" TEXT,
    "sector" TEXT,
    "cargo" TEXT,
    "turno" TEXT,
    "obraSocial" TEXT,
    "nroAfiliado" TEXT,
    "humandId" TEXT,
    "humandSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "empleados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periodos_liquidacion" (
    "id" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "fechaDesde" DATE NOT NULL,
    "fechaHasta" DATE NOT NULL,
    "estado" "EstadoPeriodo" NOT NULL DEFAULT 'BORRADOR',
    "cerradoEn" TIMESTAMP(3),
    "cerradoPorId" TEXT,

    CONSTRAINT "periodos_liquidacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "liquidaciones" (
    "id" TEXT NOT NULL,
    "periodoId" TEXT NOT NULL,
    "empleadoId" TEXT NOT NULL,
    "estado" "EstadoLiquidacion" NOT NULL DEFAULT 'BORRADOR',
    "totalHaberes" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalDeducciones" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "neto" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "calculadoEn" TIMESTAMP(3),
    "cerradoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "liquidaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "liquidacion_items" (
    "id" TEXT NOT NULL,
    "liquidacionId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "tipo" "TipoConcepto" NOT NULL,
    "cantidad" DECIMAL(10,4),
    "valorUnitario" DECIMAL(12,4),
    "importe" DECIMAL(12,2) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "liquidacion_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recibos" (
    "id" TEXT NOT NULL,
    "liquidacionId" TEXT NOT NULL,
    "pdfUrl" TEXT,
    "humandDocId" TEXT,
    "generadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recibos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_codigo_key" ON "categorias"("codigo");

-- CreateIndex
CREATE INDEX "escalas_salariales_categoriaId_vigenciaDesde_idx" ON "escalas_salariales"("categoriaId", "vigenciaDesde");

-- CreateIndex
CREATE UNIQUE INDEX "feriados_fecha_key" ON "feriados"("fecha");

-- CreateIndex
CREATE UNIQUE INDEX "config_liquidacion_clave_key" ON "config_liquidacion"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "empleados_legajo_key" ON "empleados"("legajo");

-- CreateIndex
CREATE UNIQUE INDEX "empleados_dni_key" ON "empleados"("dni");

-- CreateIndex
CREATE UNIQUE INDEX "empleados_cuil_key" ON "empleados"("cuil");

-- CreateIndex
CREATE UNIQUE INDEX "empleados_humandId_key" ON "empleados"("humandId");

-- CreateIndex
CREATE UNIQUE INDEX "periodos_liquidacion_anio_mes_key" ON "periodos_liquidacion"("anio", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "liquidaciones_periodoId_empleadoId_key" ON "liquidaciones"("periodoId", "empleadoId");

-- CreateIndex
CREATE UNIQUE INDEX "recibos_liquidacionId_key" ON "recibos"("liquidacionId");

-- AddForeignKey
ALTER TABLE "escalas_salariales" ADD CONSTRAINT "escalas_salariales_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "empleados" ADD CONSTRAINT "empleados_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidaciones" ADD CONSTRAINT "liquidaciones_periodoId_fkey" FOREIGN KEY ("periodoId") REFERENCES "periodos_liquidacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidaciones" ADD CONSTRAINT "liquidaciones_empleadoId_fkey" FOREIGN KEY ("empleadoId") REFERENCES "empleados"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidacion_items" ADD CONSTRAINT "liquidacion_items_liquidacionId_fkey" FOREIGN KEY ("liquidacionId") REFERENCES "liquidaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recibos" ADD CONSTRAINT "recibos_liquidacionId_fkey" FOREIGN KEY ("liquidacionId") REFERENCES "liquidaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
