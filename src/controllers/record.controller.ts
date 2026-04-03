import { Response, NextFunction, RequestHandler } from 'express';
import { RecordService, CreateRecordBody, UpdateRecordBody, RecordFilters } from '../services/record.service';
import { ApiError } from '../utils/ApiError';
import { AuthenticatedRequest, TransactionType } from '../types';

function parsePositiveInt(value: unknown, field: string): number | undefined {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw ApiError.badRequest(`${field} must be a positive integer.`);
  return n;
}

function parsePositiveFloat(value: unknown): number {
  const n = Number(value);
  if (isNaN(n) || n <= 0) throw ApiError.badRequest('amount must be a positive number.');
  return n;
}

export class RecordController {
  static create: RequestHandler = async (req, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user } = req as AuthenticatedRequest;
      const body: CreateRecordBody = {
        amount:   parsePositiveFloat(req.body.amount),
        type:     req.body.type as TransactionType,
        category: req.body.category,
        date:     req.body.date,
        notes:    req.body.notes,
      };
      const record = RecordService.createRecord(user.sub, body);
      _res.status(201).json({ success: true, data: { record } });
    } catch (err) { next(err); }
  };

  static getAll: RequestHandler = async (req, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user } = req as AuthenticatedRequest;
      const q = req.query;
      const filters: RecordFilters = {
        type:      q['type']      ? (q['type'] as TransactionType) : undefined,
        category:  q['category']  ? String(q['category'])          : undefined,
        startDate: q['startDate'] ? String(q['startDate'])         : undefined,
        endDate:   q['endDate']   ? String(q['endDate'])           : undefined,
        page:      parsePositiveInt(q['page'],  'page'),
        limit:     parsePositiveInt(q['limit'], 'limit'),
      };
      const result = RecordService.getRecords(filters, user.role, user.sub);
      res.status(200).json({ success: true, data: result });
    } catch (err) { next(err); }
  };

  static update: RequestHandler = async (req, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user } = req as AuthenticatedRequest;
      const id = parsePositiveInt(req.params['id'], 'id');
      if (!id) throw ApiError.badRequest('Invalid record id.');

      const data: UpdateRecordBody = {};
      if (req.body.amount   !== undefined) data.amount   = parsePositiveFloat(req.body.amount);
      if (req.body.type     !== undefined) data.type     = req.body.type as TransactionType;
      if (req.body.category !== undefined) data.category = req.body.category;
      if (req.body.date     !== undefined) data.date     = req.body.date;
      if (req.body.notes    !== undefined) data.notes    = req.body.notes;

      const record = RecordService.updateRecord(id, user.sub, user.role, data);
      res.status(200).json({ success: true, data: { record } });
    } catch (err) { next(err); }
  };

  static delete: RequestHandler = async (req, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user } = req as AuthenticatedRequest;
      const id = parsePositiveInt(req.params['id'], 'id');
      if (!id) throw ApiError.badRequest('Invalid record id.');

      const result = RecordService.deleteRecord(id, user.sub, user.role);
      res.status(200).json({ success: true, data: result });
    } catch (err) { next(err); }
  };
}