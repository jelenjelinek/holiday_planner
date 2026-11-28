import { auditLog } from '../db/schema';
import type { Db } from '../env';

export const audit = (db: Db, actor: string, action: string, entity: string, entityId: string | null, data?: unknown) =>
  db.insert(auditLog).values({ actor, action, entity, entityId, data: data ?? null });
