import { Request } from 'express';

// ─── Enums ────────────────────────────────────────────────────────────────────

export enum Role {
  Admin = 'admin',
  Analyst = 'analyst',
  Viewer = 'viewer',
}

export enum TransactionType {
  Income = 'income',
  Expense = 'expense',
}

// ─── DB Row Interfaces ────────────────────────────────────────────────────────

export interface UserRow {
  id: number;
  username: string;
  email: string;
  password: string;
  role: Role;
  created_at: string;
  updated_at: string;
}

export interface FinancialRecordRow {
  id: number;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
  notes: string | null;
  created_by: number;
  created_at: string;
  updated_at: string;
}

// ─── DTOs ─────────────────────────────────────────────────────────────────────

export interface RegisterDTO {
  username: string;
  email: string;
  password: string;
  role?: Role;
}

export interface LoginDTO {
  email: string;
  password: string;
}

export interface CreateFinancialRecordDTO {
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
  notes?: string;
}

export interface UpdateFinancialRecordDTO {
  amount?: number;
  type?: TransactionType;
  category?: string;
  date?: string;
  notes?: string;
}

export interface FinancialRecordQueryDTO {
  type?: TransactionType;
  category?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

// ─── JWT Payload ──────────────────────────────────────────────────────────────

export interface JwtPayload {
  sub: number;        // user id
  username: string;
  email: string;
  role: Role;
  iat?: number;
  exp?: number;
}

// ─── Express Request Augmentation ────────────────────────────────────────────

export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}

// ─── API Response Shapes ──────────────────────────────────────────────────────

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: number;
    message: string;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// ─── Pagination ───────────────────────────────────────────────────────────────

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}