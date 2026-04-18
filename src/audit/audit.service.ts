import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class AuditService {
    constructor(private db: DatabaseService) { }

    async log(data: {
        userId?: string;
        action: string;
        resourceType: string;
        resourceId: string;
        changes?: any;
        ipAddress?: string;
        userAgent?: string;
    }) {
        return this.db.auditLog.create({
            data,
        });
    }
}