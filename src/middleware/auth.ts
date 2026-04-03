import { Request, Response, NextFunction } from 'express';
import jwt, { TokenExpiredError, JsonWebTokenError } from 'jsonwebtoken';
import { ApiError } from '../utils/ApiError';
import { JwtPayload, AuthenticatedRequest } from '../types';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const secret = process.env['JWT_SECRET'];
  if (!secret) { next(ApiError.internal('JWT_SECRET is not configured.')); return; }

  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(ApiError.unauthorized('Missing or malformed Authorization header.')); return;
  }

  const token = authHeader.slice(7);

  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === 'string' || !decoded) {
      next(ApiError.unauthorized('Invalid token payload.')); return;
    }
    (req as AuthenticatedRequest).user = decoded as unknown as JwtPayload;
    next();
  } catch (err) {
    if (err instanceof TokenExpiredError) {
      next(ApiError.unauthorized('Token has expired.')); return;
    }
    if (err instanceof JsonWebTokenError) {
      next(ApiError.unauthorized('Invalid token.')); return;
    }
    next(err);
  }
}