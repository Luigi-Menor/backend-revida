import { IsEmail, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
    @ApiProperty({ example: 'user@example.com', description: 'Correo electrónico registrado' })
    @IsEmail()
    email: string;

    @ApiProperty({ example: 'Password123!', description: 'Contraseña del usuario' })
    @IsString()
    password: string;
}