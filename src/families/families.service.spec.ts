import { Test, TestingModule } from '@nestjs/testing';
import { FamiliesService } from './families.service';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';

describe('FamiliesService', () => {
    let service: FamiliesService;
    let db: DatabaseService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                FamiliesService,
                {
                    provide: DatabaseService,
                    useValue: {
                        family: {
                            create: jest.fn(),
                            findMany: jest.fn(),
                            findUnique: jest.fn(),
                            findFirst: jest.fn(),
                            update: jest.fn(),
                            count: jest.fn(),
                        },
                        familyMember: {
                            create: jest.fn(),
                            findMany: jest.fn(),
                            findFirst: jest.fn(),
                        },
                    },
                },
                {
                    provide: AuditService,
                    useValue: {
                        log: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<FamiliesService>(FamiliesService);
        db = module.get<DatabaseService>(DatabaseService);
    });

    it('debe estar definido', () => {
        expect(service).toBeDefined();
    });

    describe('createFamily', () => {
        it('debe crear una familia correctamente', async () => {
            const dto = {
                headOfFamily: 'Juan Pérez',
                municipio: 'Bogotá',
                latitude: 4.7,
                longitude: -74.0,
            };

            const mockFamily = {
                id: '123',
                familyCode: 'RVD-DC-2026-0001',
                ...dto,
                headCedulaHash: 'hash',
                isActive: true,
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            (db.family.findFirst as jest.Mock).mockResolvedValue(null);
            (db.family.create as jest.Mock).mockResolvedValue(mockFamily);

            const result = await service.createFamily('user-123', dto);

            expect(result.familyCode).toContain('RVD-');
            expect(db.family.create).toHaveBeenCalled();
        });
    });

    describe('getFamilyById', () => {
        it('debe obtener una familia por ID', async () => {
            const mockFamily = {
                id: '123',
                familyCode: 'RVD-DC-2026-0001',
                headOfFamily: 'Juan Pérez',
                municipio: 'Bogotá',
                members: [],
                cases: [],
                surveys: [],
                isActive: true,
            };

            (db.family.findUnique as jest.Mock).mockResolvedValue(mockFamily);

            const result = await service.getFamilyById('123');

            expect(result.id).toBe('123');
        });
    });
});