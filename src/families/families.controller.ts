import {
    Controller,
    Get,
    Post,
    Put,
    Delete,
    Body,
    Param,
    Query,
    UseGuards,
    Request,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FamiliesService } from './families.service';
import { CreateFamilyDto } from './dto/create-family.dto';
import { UpdateFamilyDto } from './dto/update-family.dto';

@ApiTags('Families')
@ApiBearerAuth()
@Controller('families')
@UseGuards(AuthGuard('jwt'))
export class FamiliesController {
    constructor(private familiesService: FamiliesService) { }

    /**
     * Crear una nueva familia
     */
    @Post()
    @ApiOperation({ summary: 'Crear una nueva familia' })
    async createFamily(
        @Request() req,
        @Body() dto: CreateFamilyDto,
    ) {
        return this.familiesService.createFamily(req.user.id, dto);
    }

    /**
     * Obtener todas las familias (con paginación)
     */
    @Get()
    @ApiOperation({ summary: 'Obtener todas las familias' })
    async getAllFamilies(
        @Query('skip') skip: string = '0',
        @Query('take') take: string = '20',
        @Query('territorio') territorio?: string,
    ) {
        return this.familiesService.getAllFamilies(
            parseInt(skip),
            parseInt(take),
            territorio,
        );
    }

    /**
     * Obtener una familia por ID
     */
    @Get(':id')
    @ApiOperation({ summary: 'Obtener familia por ID' })
    async getFamilyById(@Param('id') id: string) {
        return this.familiesService.getFamilyById(id);
    }

    /**
     * Obtener familia por código (RVD-...)
     */
    @Get('code/:code')
    @ApiOperation({ summary: 'Obtener familia por código' })
    async getFamilyByCode(@Param('code') code: string) {
        return this.familiesService.getFamilyByCode(code);
    }

    /**
     * Actualizar una familia
     */
    @Put(':id')
    @ApiOperation({ summary: 'Actualizar familia' })
    async updateFamily(
        @Request() req,
        @Param('id') id: string,
        @Body() dto: UpdateFamilyDto,
    ) {
        return this.familiesService.updateFamily(req.user.id, id, dto);
    }

    /**
     * Desactivar una familia
     */
    @Delete(':id')
    @ApiOperation({ summary: 'Desactivar familia' })
    async deactivateFamily(
        @Request() req,
        @Param('id') id: string,
    ) {
        return this.familiesService.deactivateFamily(req.user.id, id);
    }

    /**
     * Agregar miembro a la familia
     */
    @Post(':id/members')
    @ApiOperation({ summary: 'Agregar miembro a la familia' })
    async addMember(
        @Request() req,
        @Param('id') familyId: string,
        @Body() data: any,
    ) {
        return this.familiesService.addMember(req.user.id, familyId, data);
    }

    /**
     * Obtener miembros de la familia
     */
    @Get(':id/members')
    @ApiOperation({ summary: 'Obtener miembros de la familia' })
    async getFamilyMembers(@Param('id') familyId: string) {
        return this.familiesService.getFamilyMembers(familyId);
    }

    /**
     * Detectar posibles duplicados
     */
    @Post('detect-duplicates')
    @ApiOperation({ summary: 'Detectar posibles duplicados' })
    async detectDuplicates(
        @Body() data: { headOfFamily: string; municipio: string },
    ) {
        return this.familiesService.detectDuplicates(data.headOfFamily, data.municipio);
    }
}