import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError';
import { AuthenticatedRequest, Role } from '../types';

export function requireRoles(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      next(ApiError.unauthorized('Authentication required.')); return;
    }

    if (!roles.includes(authReq.user.role as Role)) {
      next(ApiError.forbidden('You do not have permission to access this resource.')); return;
    }

    next();
  };
}