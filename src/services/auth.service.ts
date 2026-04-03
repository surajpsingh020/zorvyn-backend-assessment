import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { db } from '../config/database';
import { ApiError } from '../utils/ApiError';
import { UserRow, Role, JwtPayload } from '../types';

const SALT_ROUNDS  = 12;
const JWT_SECRET   = process.env['JWT_SECRET']   ?? '';
const JWT_EXPIRES  = process.env['JWT_EXPIRES_IN'] ?? '8h';

export interface RegisterDTO {
  username: string;
  email:    string;
  password: string;
  role?:    Role;
}

export interface LoginDTO {
  email:    string;
  password: string;
}

export type SafeUser = Omit<UserRow, 'password'>;

export interface AuthResult {
  user:  SafeUser;
  token: string;
}

function toSafeUser(row: UserRow): SafeUser {
  const { password: _pw, ...safe } = row;
  return safe;
}

function signToken(user: UserRow): string {
  if (!JWT_SECRET) throw ApiError.internal('JWT_SECRET is not configured.');

  const payload: JwtPayload = {
    sub:      user.id,
    username: user.username,
    email:    user.email,
    role:     user.role,
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES } as jwt.SignOptions);
}

export class AuthService {
  static async registerUser(dto: RegisterDTO): Promise<AuthResult> {
    if (!dto.username?.trim()) throw ApiError.badRequest('Username is required.');
    if (!dto.email?.trim())    throw ApiError.badRequest('Email is required.');
    if (!dto.password)         throw ApiError.badRequest('Password is required.');
    if (dto.password.length < 8) {
      throw ApiError.badRequest('Password must be at least 8 characters.');
    }

    const existing = db
      .prepare<[string, string], { id: number }>(
        'SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1'
      )
      .get(dto.email.trim().toLowerCase(), dto.username.trim());

    if (existing) throw ApiError.conflict('Email or username is already in use.');

    const hashed = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const role   = dto.role && Object.values(Role).includes(dto.role) ? dto.role : Role.Viewer;

    const row = db
      .prepare<[string, string, string, string], UserRow>(`
        INSERT INTO users (username, email, password, role)
        VALUES (?, ?, ?, ?)
        RETURNING *
      `)
      .get(dto.username.trim(), dto.email.trim().toLowerCase(), hashed, role);

    if (!row) throw ApiError.internal('Failed to create user.');

    return { user: toSafeUser(row), token: signToken(row) };
  }

  static async loginUser(dto: LoginDTO): Promise<AuthResult> {
    if (!dto.email?.trim()) throw ApiError.badRequest('Email is required.');
    if (!dto.password)      throw ApiError.badRequest('Password is required.');

    const row = db
      .prepare<[string], UserRow>(
        'SELECT * FROM users WHERE email = ? LIMIT 1'
      )
      .get(dto.email.trim().toLowerCase());

    if (!row) throw ApiError.unauthorized('Invalid credentials.');

    const match = await bcrypt.compare(dto.password, row.password);
    if (!match) throw ApiError.unauthorized('Invalid credentials.');

    return { user: toSafeUser(row), token: signToken(row) };
  }
}