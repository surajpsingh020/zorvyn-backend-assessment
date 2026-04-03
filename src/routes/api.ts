import { Router } from 'express';
import { AuthController }      from '../controllers/auth.controller';
import { RecordController }    from '../controllers/record.controller';
import { DashboardController } from '../controllers/dashboard.controller';
import { authenticate }        from '../middleware/auth';
import { requireRoles }        from '../middleware/rbac';
import { Role } from '../types';

const router = Router();

// ─── Auth ─────────────────────────────────────────────────────────────────────

router.post('/auth/register', AuthController.register);
router.post('/auth/login',    AuthController.login);

// ─── Financial Records ────────────────────────────────────────────────────────

router.post(
  '/records',
  authenticate,
  requireRoles(Role.Admin),
  RecordController.create,
);

router.get(
  '/records',
  authenticate,
  requireRoles(Role.Admin, Role.Analyst, Role.Viewer),
  RecordController.getAll,
);

router.put(
  '/records/:id',
  authenticate,
  requireRoles(Role.Admin, Role.Analyst, Role.Viewer),
  RecordController.update,
);

router.delete(
  '/records/:id',
  authenticate,
  requireRoles(Role.Admin, Role.Analyst, Role.Viewer),
  RecordController.delete,
);

// ─── Dashboard ────────────────────────────────────────────────────────────────

router.get(
  '/dashboard/summary',
  authenticate,
  requireRoles(Role.Admin, Role.Analyst, Role.Viewer),
  DashboardController.getSummary,
);

export default router;