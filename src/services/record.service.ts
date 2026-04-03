import { db } from '../config/database';
import { ApiError } from '../utils/ApiError';
import { Role, FinancialRecordRow, TransactionType } from '../types';

export interface CreateRecordBody {
  amount:   number;
  type:     TransactionType;
  category: string;
  date:     string;
  notes?:   string;
}

export type UpdateRecordBody = Partial<CreateRecordBody>;

export interface RecordFilters {
  type?:      TransactionType;
  category?:  string;
  startDate?: string;
  endDate?:   string;
  page?:      number;
  limit?:     number;
}

export interface PaginatedRecords {
  items:      FinancialRecordRow[];
  total:      number;
  page:       number;
  limit:      number;
  totalPages: number;
}

export class RecordService {
  static createRecord(userId: number, data: CreateRecordBody): FinancialRecordRow {
    if (!Object.values(TransactionType).includes(data.type)) {
      throw ApiError.badRequest(`Invalid type. Must be 'income' or 'expense'.`);
    }
    if (!data.category?.trim()) throw ApiError.badRequest('Category is required.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
      throw ApiError.badRequest('Date must be in YYYY-MM-DD format.');
    }

    const row = db
      .prepare<[number, string, string, string, string | null, number], FinancialRecordRow>(`
        INSERT INTO financial_records (amount, type, category, date, notes, created_by)
        VALUES (?, ?, ?, ?, ?, ?)
        RETURNING *
      `)
      .get(data.amount, data.type, data.category.trim(), data.date, data.notes?.trim() ?? null, userId);

    if (!row) throw ApiError.internal('Failed to create record.');
    return row;
  }

  static getRecords(filters: RecordFilters, userRole: string, userId: number): PaginatedRecords {
    const page   = Math.max(1, filters.page  ?? 1);
    const limit  = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (userRole === Role.Viewer) {
      conditions.push('r.created_by = ?');
      params.push(userId);
    }
    if (filters.type) {
      if (!Object.values(TransactionType).includes(filters.type)) {
        throw ApiError.badRequest('Invalid type filter.');
      }
      conditions.push('r.type = ?');
      params.push(filters.type);
    }
    if (filters.category) { conditions.push('r.category = ?'); params.push(filters.category.trim()); }
    if (filters.startDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(filters.startDate)) throw ApiError.badRequest('startDate must be YYYY-MM-DD.');
      conditions.push('r.date >= ?'); params.push(filters.startDate);
    }
    if (filters.endDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(filters.endDate)) throw ApiError.badRequest('endDate must be YYYY-MM-DD.');
      conditions.push('r.date <= ?'); params.push(filters.endDate);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = (
      db.prepare<(string | number)[], { count: number }>(
        `SELECT COUNT(*) as count FROM financial_records r ${where}`
      ).get(...params) ?? { count: 0 }
    ).count;

    const items = db
      .prepare<(string | number)[], FinancialRecordRow>(
        `SELECT r.* FROM financial_records r ${where}
         ORDER BY r.date DESC, r.id DESC LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  static updateRecord(id: number, userId: number, role: string, data: UpdateRecordBody): FinancialRecordRow {
    const existing = db
      .prepare<[number], FinancialRecordRow>('SELECT * FROM financial_records WHERE id = ?')
      .get(id);

    if (!existing) throw ApiError.notFound('Record not found.');

    if (role === Role.Viewer && existing.created_by !== userId) {
      throw ApiError.forbidden('You do not have permission to update this record.');
    }

    if (data.type && !Object.values(TransactionType).includes(data.type)) {
      throw ApiError.badRequest(`Invalid type. Must be 'income' or 'expense'.`);
    }
    if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
      throw ApiError.badRequest('Date must be in YYYY-MM-DD format.');
    }
    if (data.amount !== undefined && data.amount <= 0) {
      throw ApiError.badRequest('Amount must be greater than 0.');
    }

    const merged = {
      amount:   data.amount   ?? existing.amount,
      type:     data.type     ?? existing.type,
      category: data.category ?? existing.category,
      date:     data.date     ?? existing.date,
      notes:    data.notes    ?? existing.notes,
    };

    const updated = db
      .prepare<[number, string, string, string, string | null, number], FinancialRecordRow>(`
        UPDATE financial_records
        SET amount = ?, type = ?, category = ?, date = ?, notes = ?
        WHERE id = ?
        RETURNING *
      `)
      .get(merged.amount, merged.type, merged.category, merged.date, merged.notes ?? null, id);

    if (!updated) throw ApiError.internal('Failed to update record.');
    return updated;
  }

  static deleteRecord(id: number, userId: number, role: string): { id: number } {
    const existing = db
      .prepare<[number], FinancialRecordRow>('SELECT * FROM financial_records WHERE id = ?')
      .get(id);

    if (!existing) throw ApiError.notFound('Record not found.');

    if (role === Role.Viewer && existing.created_by !== userId) {
      throw ApiError.forbidden('You do not have permission to delete this record.');
    }

    db.prepare<[number]>('DELETE FROM financial_records WHERE id = ?').run(id);

    return { id };
  }
}