import { IsEmail, IsString, MinLength, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
    @ApiProperty({ example: 'user@example.com', description: 'Correo electrónico del usuario' })
    @IsEmail()
    email: string;

    @ApiProperty({ example: 'jdoe', description: 'Nombre de usuario único' })
    @IsString()
    @MinLength(4)
    username: string;

    @ApiProperty({ example: 'Password123!', description: 'Contraseña segura (mín. 8 caracteres)' })
    @IsString()
    @MinLength(8)
    password: string;

    @ApiProperty({ example: 'John', description: 'Primer nombre' })
    @IsString()
    firstName: string;

    @ApiProperty({ example: 'Doe', description: 'Apellidos' })
    @IsString()
    lastName: string;

    @ApiProperty({ 
        enum: ['field_professional', 'coordinator', 'analyst', 'admin'],
        example: 'field_professional',
        description: 'Rol asignado en el sistema' 
    })
    @IsEnum(['field_professional', 'coordinator', 'analyst', 'admin'])
    role: string;

    @ApiProperty({ example: 'Bogotá', description: 'Territorio asignado (opcional)', required: false })
    @IsString()
    @IsOptional()
    territory?: string;
}