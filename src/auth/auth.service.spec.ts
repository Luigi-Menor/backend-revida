import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

describe('AuthService', () => {
    let service: AuthService;
    let db: DatabaseService;

    const mockUser = {
        id: '123',
        email: 'test@example.com',
        username: 'testuser',
        passwordHash: '',
        firstName: 'Test',
        lastName: 'User',
        role: 'field_professional',
        territory: 'Bogotá',
        isActive: true,
        lastLogin: null,
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AuthService,
                {
                    provide: DatabaseService,
                    useValue: {
                        user: {
                            findFirst: jest.fn(),
                            findUnique: jest.fn(),
                            create: jest.fn(),
                            update: jest.fn(),
                        },
                        refreshToken: {
                            create: jest.fn(),
                            delete: jest.fn(),
                            findUnique: jest.fn(),
                        },
                    },
                },
                {
                    provide: AuditService,
                    useValue: {
                        log: jest.fn(),
                    },
                },
                {
                    provide: JwtService,
                    useValue: {
                        sign: jest.fn(() => 'mock-jwt-token'),
                    },
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key) => {
                            if (key === 'JWT_SECRET') return 'test-secret';
                            if (key === 'JWT_EXPIRATION') return '15m';
                            return null;
                        }),
                    },
                },
            ],
        }).compile();

        service = module.get<AuthService>(AuthService);
        db = module.get<DatabaseService>(DatabaseService);
    });

    it('debe estar definido', () => {
        expect(service).toBeDefined();
    });

    describe('register', () => {
        it('debe registrar un usuario correctamente', async () => {
            const dto = {
                email: 'newuser@example.com',
                username: 'newuser',
                password: 'password123',
                firstName: 'New',
                lastName: 'User',
                role: 'field_professional',
            };

            (db.user.findFirst as jest.Mock).mockResolvedValue(null);
            (db.user.create as jest.Mock).mockResolvedValue(mockUser);

            const result = await service.register(dto);

            expect(result.userId).toBe(mockUser.id);
            expect(db.user.create).toHaveBeenCalled();
        });

        it('debe rechazar si el email ya existe', async () => {
            const dto = {
                email: 'test@example.com',
                username: 'anotheruser',
                password: 'password123',
                firstName: 'Test',
                lastName: 'User',
                role: 'field_professional',
            };

            (db.user.findFirst as jest.Mock).mockResolvedValue(mockUser);

            await expect(service.register(dto)).rejects.toThrow(BadRequestException);
        });
    });

    describe('login', () => {
        it('debe retornar token si las credenciales son válidas', async () => {
            const hashedPassword = await bcrypt.hash('password123', 12);
            const userWithHash = { ...mockUser, passwordHash: hashedPassword };

            (db.user.findUnique as jest.Mock).mockResolvedValue(userWithHash);
            (db.user.update as jest.Mock).mockResolvedValue(userWithHash);
            (db.refreshToken.create as jest.Mock).mockResolvedValue({ id: 'token-id' });

            const result = await service.login({
                email: 'test@example.com',
                password: 'password123',
            });

            expect(result.accessToken).toBe('mock-jwt-token');
            expect(result.refreshToken).toBeDefined();
            expect(result.user.email).toBe(mockUser.email);
        });

        it('debe rechazar si el usuario no existe', async () => {
            (db.user.findUnique as jest.Mock).mockResolvedValue(null);

            await expect(
                service.login({
                    email: 'nonexistent@example.com',
                    password: 'password123',
                }),
            ).rejects.toThrow(UnauthorizedException);
        });
    });
});