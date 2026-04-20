import { IsString, IsOptional, IsNumber, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateFamilyDto {
    @ApiProperty({ example: 'Juan Pérez' })
    @IsString()
    @MinLength(3)
    headOfFamily: string;

    @ApiProperty({ example: 'Bogotá' })
    @IsString()
    municipio: string;

    @ApiProperty({ example: 4.7110, required: false })
    @IsOptional()
    @IsNumber()
    latitude?: number;

    @ApiProperty({ example: -74.0721, required: false })
    @IsOptional()
    @IsNumber()
    longitude?: number;
}