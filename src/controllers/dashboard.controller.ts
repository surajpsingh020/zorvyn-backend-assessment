import { Response, NextFunction, RequestHandler } from 'express';
import { DashboardService } from '../services/dashboard.service';
import { AuthenticatedRequest } from '../types';

export class DashboardController {
  static getSummary: RequestHandler = (req, res: Response, next: NextFunction): void => {
    try {
      const { sub: userId, role } = (req as AuthenticatedRequest).user;

      const data = DashboardService.getSummary(userId, role);

      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  };
}