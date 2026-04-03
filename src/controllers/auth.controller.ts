import { Request, Response, NextFunction, RequestHandler } from 'express';
import { AuthService } from '../services/auth.service';
import { Role } from '../types';

export class AuthController {
  static register: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { username, email, password, role } = req.body as {
        username: string;
        email:    string;
        password: string;
        role?:    Role;
      };

      const result = await AuthService.registerUser({ username, email, password, role });

      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  };

  static login: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email, password } = req.body as { email: string; password: string };

      const result = await AuthService.loginUser({ email, password });

      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  };
}