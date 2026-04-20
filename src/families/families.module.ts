import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuditModule } from '../audit/audit.module';
import { FamiliesService } from './families.service';
import { FamiliesController } from './families.controller';

@Module({
    imports: [DatabaseModule, AuditModule],
    controllers: [FamiliesController],
    providers: [FamiliesService],
    exports: [FamiliesService],
})
export class FamiliesModule { }