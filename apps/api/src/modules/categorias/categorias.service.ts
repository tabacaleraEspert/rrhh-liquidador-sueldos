import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'
import { CreateCategoriaDto } from './dto/create-categoria.dto.js'
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js'
import { CreateEscalaDto } from './dto/create-escala.dto.js'

@Injectable()
export class CategoriasService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const hoy = new Date()
    const categorias = await this.prisma.categoria.findMany({
      include: {
        escalas: {
          where: {
            vigenciaDesde: { lte: hoy },
            OR: [{ vigenciaHasta: null }, { vigenciaHasta: { gte: hoy } }],
          },
          orderBy: { vigenciaDesde: 'desc' },
          take: 1,
        },
        _count: { select: { empleados: true } },
      },
      orderBy: { codigo: 'asc' },
    })

    return categorias.map((c) => ({
      ...c,
      escalaVigente: c.escalas[0] ?? null,
      escalas: undefined,
    }))
  }

  async findOne(id: string) {
    const cat = await this.prisma.categoria.findUnique({
      where: { id },
      include: {
        escalas: { orderBy: { vigenciaDesde: 'desc' } },
        _count: { select: { empleados: true } },
      },
    })
    if (!cat) throw new NotFoundException(`Categoría ${id} no encontrada`)
    return cat
  }

  async create(dto: CreateCategoriaDto) {
    const existe = await this.prisma.categoria.findUnique({ where: { codigo: dto.codigo } })
    if (existe) throw new ConflictException(`Ya existe una categoría con código "${dto.codigo}"`)

    return this.prisma.categoria.create({
      data: {
        codigo: dto.codigo.toUpperCase(),
        nombre: dto.nombre,
        descripcion: dto.descripcion,
        activa: dto.activa ?? true,
      },
    })
  }

  async update(id: string, dto: UpdateCategoriaDto) {
    await this.findOne(id)

    if (dto.codigo) {
      const existe = await this.prisma.categoria.findFirst({
        where: { codigo: dto.codigo.toUpperCase(), id: { not: id } },
      })
      if (existe) throw new ConflictException(`Ya existe una categoría con código "${dto.codigo}"`)
    }

    return this.prisma.categoria.update({
      where: { id },
      data: {
        ...(dto.codigo && { codigo: dto.codigo.toUpperCase() }),
        ...(dto.nombre && { nombre: dto.nombre }),
        ...(dto.descripcion !== undefined && { descripcion: dto.descripcion }),
        ...(dto.activa !== undefined && { activa: dto.activa }),
      },
    })
  }

  async remove(id: string) {
    await this.findOne(id)
    return this.prisma.categoria.update({ where: { id }, data: { activa: false } })
  }

  // ── Escalas ──────────────────────────────────────────────────────────────────

  async getEscalas(categoriaId: string) {
    await this.findOne(categoriaId)
    return this.prisma.escalaSalarial.findMany({
      where: { categoriaId },
      orderBy: { vigenciaDesde: 'desc' },
    })
  }

  async addEscala(categoriaId: string, dto: CreateEscalaDto) {
    await this.findOne(categoriaId)

    const nuevaDesde = new Date(dto.vigenciaDesde)

    // Cierra la escala vigente si su vigenciaHasta es null
    const vigente = await this.prisma.escalaSalarial.findFirst({
      where: {
        categoriaId,
        vigenciaHasta: null,
        vigenciaDesde: { lt: nuevaDesde },
      },
      orderBy: { vigenciaDesde: 'desc' },
    })

    if (vigente) {
      const cierreHasta = new Date(nuevaDesde)
      cierreHasta.setDate(cierreHasta.getDate() - 1)
      await this.prisma.escalaSalarial.update({
        where: { id: vigente.id },
        data: { vigenciaHasta: cierreHasta },
      })
    }

    return this.prisma.escalaSalarial.create({
      data: {
        categoriaId,
        vigenciaDesde: nuevaDesde,
        vigenciaHasta: dto.vigenciaHasta ? new Date(dto.vigenciaHasta) : null,
        salarioBasico: dto.salarioBasico,
      },
    })
  }

  async removeEscala(categoriaId: string, escalaId: string) {
    const escala = await this.prisma.escalaSalarial.findFirst({
      where: { id: escalaId, categoriaId },
    })
    if (!escala) throw new NotFoundException(`Escala ${escalaId} no encontrada`)
    return this.prisma.escalaSalarial.delete({ where: { id: escalaId } })
  }

  async getVigente(categoriaId: string, fecha: Date = new Date()) {
    return this.prisma.escalaSalarial.findFirst({
      where: {
        categoriaId,
        vigenciaDesde: { lte: fecha },
        OR: [{ vigenciaHasta: null }, { vigenciaHasta: { gte: fecha } }],
      },
      orderBy: { vigenciaDesde: 'desc' },
    })
  }
}
