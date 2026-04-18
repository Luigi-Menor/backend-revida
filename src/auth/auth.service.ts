import { Injectable, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import * as bcrypt from 'bcryptjs';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { randomUUID } from 'crypto';

@Injectable()
export class AuthService {
    constructor(
        private db: DatabaseService,
        private jwtService: JwtService,
        private auditService: AuditService,
        private config: ConfigService,
    ) { }

    async register(data: RegisterDto) {
        const existing = await this.db.user.findFirst({
            where: {
                OR: [{ email: data.email }, { username: data.username }],
            },
        });

        if (existing) {
            throw new BadRequestException('Email o username ya existe');
        }

        const passwordHash = await bcrypt.hash(data.password, 12);

        const user = await this.db.user.create({
            data: {
                email: data.email,
                username: data.username,
                passwordHash,
                firstName: data.firstName,
                lastName: data.lastName,
                role: data.role,
                territory: data.territory,
            },
        });

        await this.auditService.log({
            action: 'USER_REGISTERED',
            resourceType: 'User',
            resourceId: user.id,
        });

        return { message: 'Usuario registrado exitosamente', userId: user.id };
    }

    async login(data: LoginDto) {
        const user = await this.db.user.findUnique({
            where: { email: data.email },
        });

        if (!user) {
            throw new UnauthorizedException('Credenciales inválidas');
        }

        const isPasswordValid = await bcrypt.compare(data.password, user.passwordHash);
        if (!isPasswordValid) {
            throw new UnauthorizedException('Credenciales inválidas');
        }

        if (!user.isActive) {
            throw new UnauthorizedException('Usuario desactivado');
        }

        const accessToken = this.generateAccessToken(user);
        const refreshToken = await this.generateRefreshToken(user.id);

        await this.db.user.update({
            where: { id: user.id },
            data: { lastLogin: new Date() },
        });

        await this.auditService.log({
            userId: user.id,
            action: 'USER_LOGIN',
            resourceType: 'User',
            resourceId: user.id,
        });

        return {
            accessToken,
            refreshToken,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                firstName: user.firstName,
                lastName: user.lastName,
            },
        };
    }

    async refresh(oldRefreshToken: string) {
        const tokenHash = await bcrypt.hash(oldRefreshToken, 10); // Simple hash for search (Note: Better to store raw or search then verify)
        // Note: For searching hashed tokens, we usually store a hint or just clear then regenerate.
        // For simplicity in this demo, we'll find by finding the latest valid one and verifying.
        // Better yet: search by id if included in token, or just search the tokenHash if unique.
        
        const storedToken = await this.db.refreshToken.findUnique({
            where: { tokenHash: oldRefreshToken },
            include: { user: true }
        });

        if (!storedToken || storedToken.expiresAt < new Date()) {
            throw new UnauthorizedException('Token de refresco inválido o expirado');
        }

        const accessToken = this.generateAccessToken(storedToken.user);
        
        // Rotación de token
        await this.db.refreshToken.delete({ where: { id: storedToken.id } });
        const refreshToken = await this.generateRefreshToken(storedToken.user.id);

        return { accessToken, refreshToken };
    }

    private generateAccessToken(user: any) {
        return this.jwtService.sign(
            {
                sub: user.id,
                email: user.email,
                role: user.role,
                territory: user.territory,
            },
            { 
                secret: this.config.get('JWT_SECRET'),
                expiresIn: this.config.get<any>('JWT_EXPIRATION', '15m') 
            },
        );
    }

    private async generateRefreshToken(userId: string) {
        const token = randomUUID();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7); // 7 días

        await this.db.refreshToken.create({
            data: {
                userId,
                tokenHash: token, // En producción deberíamos guardar un hash de este token
                expiresAt,
            },
        });

        return token;
    }

    async validateUser(id: string) {
        const user = await this.db.user.findUnique({
            where: { id },
            select: {
                id: true,
                email: true,
                role: true,
                territory: true,
                isActive: true,
            },
        });

        return user;
    }
}