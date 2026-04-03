import { db } from '../config/database';
import { Role } from '../types';

export interface CategoryBreakdown {
  [category: string]: number;
}

export interface DashboardSummary {
  totalIncome:    number;
  totalExpenses:  number;
  netBalance:     number;
  recordCount:    number;
  byCategory:     CategoryBreakdown;
}

interface TotalsRow {
  totalIncome:   number | null;
  totalExpenses: number | null;
  recordCount:   number;
}

interface CategoryRow {
  category: string;
  total:    number;
}

export class DashboardService {
  static getSummary(userId: number, role: string): DashboardSummary {
    const isRestricted = role === Role.Viewer;

    const whereClause  = isRestricted ? 'WHERE created_by = ?' : '';
    const params       = isRestricted ? [userId]               : [];

    const totals = db
      .prepare<typeof params, TotalsRow>(`
        SELECT
          SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) AS totalIncome,
          SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS totalExpenses,
          COUNT(*) AS recordCount
        FROM financial_records
        ${whereClause}
      `)
      .get(...params);

    const categoryRows = db
      .prepare<typeof params, CategoryRow>(`
        SELECT category, SUM(amount) AS total
        FROM financial_records
        ${whereClause}
        GROUP BY category
        ORDER BY total DESC
      `)
      .all(...params);

    const totalIncome   = totals?.totalIncome   ?? 0;
    const totalExpenses = totals?.totalExpenses ?? 0;

    const byCategory = categoryRows.reduce<CategoryBreakdown>((acc, row) => {
      acc[row.category] = row.total;
      return acc;
    }, {});

    return {
      totalIncome,
      totalExpenses,
      netBalance:  totalIncome - totalExpenses,
      recordCount: totals?.recordCount ?? 0,
      byCategory,
    };
  }
}