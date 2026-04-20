import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import { CreateFamilyDto } from './dto/create-family.dto';
import { UpdateFamilyDto } from './dto/update-family.dto';
import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class FamiliesService {
    constructor(
        private db: DatabaseService,
        private auditService: AuditService,
    ) { }

    /**
     * Genera código único de familia: RVD-DEPTO-YEAR-SEQ
     * Ej: RVD-DC-2026-0001
     */
    private async generateFamilyCode(municipio: string): Promise<string> {
        const year = new Date().getFullYear();
        // Simplificado: usar municipio como código
        const deptCode = municipio.substring(0, 2).toUpperCase();

        // Obtener el siguiente número de secuencia
        const lastFamily = await this.db.family.findFirst({
            where: {
                familyCode: {
                    startsWith: `RVD-${deptCode}-${year}`,
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
        });

        let sequence = 1;
        if (lastFamily) {
            const lastSeq = parseInt(lastFamily.familyCode.split('-')[3]);
            sequence = lastSeq + 1;
        }

        const code = `RVD-${deptCode}-${year}-${String(sequence).padStart(4, '0')}`;
        return code;
    }

    /**
     * Hash HMAC-SHA256 de la cédula (nunca guardamos cédulas en claro)
     */
    private hashCedula(cedula: string): string {
        return crypto
            .createHmac('sha256', process.env.CEDULA_HASH_SECRET || 'default-secret')
            .update(cedula)
            .digest('hex');
    }

    /**
     * Crear una nueva familia
     */
    async createFamily(userId: string, dto: CreateFamilyDto) {
        // Generar código único
        const familyCode = await this.generateFamilyCode(dto.municipio);

        // Por ahora, usamos un hash genérico (en producción, la cédula viene de la app móvil)
        const headCedulaHash = this.hashCedula(`${dto.headOfFamily}-${Date.now()}`);

        const family = await this.db.family.create({
            data: {
                familyCode,
                headOfFamily: dto.headOfFamily,
                headCedulaHash,
                municipio: dto.municipio,
                latitude: dto.latitude,
                longitude: dto.longitude,
                isActive: true,
            },
        });

        // Log de auditoría
        await this.auditService.log({
            userId,
            action: 'FAMILY_CREATED',
            resourceType: 'Family',
            resourceId: family.id,
            changes: { familyCode, municipio: dto.municipio },
        });

        return family;
    }

    /**
     * Obtener todas las familias (con paginación)
     */
    async getAllFamilies(skip = 0, take = 20, territorio?: string) {
        const where = territorio ? { municipio: territorio } : {};

        const [families, total] = await Promise.all([
            this.db.family.findMany({
                where,
                skip,
                take,
                include: {
                    members: true,
                    cases: true,
                },
                orderBy: { createdAt: 'desc' },
            }),
            this.db.family.count({ where }),
        ]);

        return {
            data: families,
            total,
            page: Math.floor(skip / take) + 1,
            pages: Math.ceil(total / take),
        };
    }

    /**
     * Obtener una familia por ID
     */
    async getFamilyById(id: string) {
        const family = await this.db.family.findUnique({
            where: { id },
            include: {
                members: true,
                surveys: true,
                cases: {
                    include: {
                        interventions: true,
                    },
                },
            },
        });

        if (!family) {
            throw new NotFoundException(`Familia con ID ${id} no encontrada`);
        }

        return family;
    }

    /**
     * Obtener familia por código
     */
    async getFamilyByCode(familyCode: string) {
        const family = await this.db.family.findUnique({
            where: { familyCode },
            include: {
                members: true,
                cases: true,
            },
        });

        if (!family) {
            throw new NotFoundException(`Familia ${familyCode} no encontrada`);
        }

        return family;
    }

    /**
     * Actualizar una familia
     */
    async updateFamily(userId: string, id: string, dto: UpdateFamilyDto) {
        const existing = await this.getFamilyById(id); // Verifica que existe

        const updated = await this.db.family.update({
            where: { id },
            data: {
                headOfFamily: dto.headOfFamily ?? existing.headOfFamily,
                municipio: dto.municipio ?? existing.municipio,
                latitude: dto.latitude ?? existing.latitude,
                longitude: dto.longitude ?? existing.longitude,
            },
            include: {
                members: true,
            },
        });

        await this.auditService.log({
            userId,
            action: 'FAMILY_UPDATED',
            resourceType: 'Family',
            resourceId: id,
            changes: dto,
        });

        return updated;
    }

    /**
     * Desactivar una familia (soft delete)
     */
    async deactivateFamily(userId: string, id: string) {
        const family = await this.getFamilyById(id);

        const updated = await this.db.family.update({
            where: { id },
            data: { isActive: false },
        });

        await this.auditService.log({
            userId,
            action: 'FAMILY_DEACTIVATED',
            resourceType: 'Family',
            resourceId: id,
        });

        return { message: 'Familia desactivada', family: updated };
    }

    /**
     * Agregar miembro a la familia
     */
    async addMember(userId: string, familyId: string, data: any) {
        const family = await this.getFamilyById(familyId);

        // Hash de la cédula
        const cedulaHash = this.hashCedula(data.cedula);

        // Verificar que no existe miembro con la misma cédula en esta familia
        const existing = await this.db.familyMember.findFirst({
            where: {
                familyId,
                cedulaHash,
            },
        });

        if (existing) {
            throw new BadRequestException('Este miembro ya está registrado en la familia');
        }

        const member = await this.db.familyMember.create({
            data: {
                familyId,
                fullName: data.fullName,
                cedulaHash,
                relationship: data.relationship,
                age: data.age,
            },
        });

        await this.auditService.log({
            userId,
            action: 'FAMILY_MEMBER_ADDED',
            resourceType: 'FamilyMember',
            resourceId: member.id,
            changes: { familyId, relationship: data.relationship },
        });

        return member;
    }

    /**
     * Obtener miembros de la familia
     */
    async getFamilyMembers(familyId: string) {
        const members = await this.db.familyMember.findMany({
            where: { familyId, isActive: true },
        });

        return members;
    }

    /**
     * Detectar posibles duplicados (nombres similares + mismo municipio)
     */
    async detectDuplicates(headOfFamily: string, municipio: string) {
        const similar = await this.db.family.findMany({
            where: {
                municipio,
                headOfFamily: {
                    contains: headOfFamily.split(' ')[0], // Buscar por primer nombre
                    mode: 'insensitive',
                },
                isActive: true,
            },
            take: 5,
        });

        return similar;
    }
}