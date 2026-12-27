import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import type { AuthUser } from '../types/auth';
import { env } from '../config/env';
import { AppError } from './appError';

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  username?: string;
  email?: string;
  name: string;
  role: AuthUser['role'];
  groupIds?: string[];
}

export interface RefreshTokenPayload extends JwtPayload {
  sub: string;
  tokenId: string;
}

const parseJwtPayload = <TPayload extends JwtPayload>(decoded: string | JwtPayload): TPayload => {
  if (typeof decoded === 'string') {
    throw new AppError('Invalid token payload', 401, 'INVALID_TOKEN');
  }
  return decoded as TPayload;
};

export const signAccessToken = (user: AuthUser): string => {
  const payload: AccessTokenPayload = {
    sub: user.id,
    username: user.username,
    email: user.email,
    name: user.name,
    role: user.role,
    groupIds: user.groupIds ?? [],
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  });
};

export const signRefreshToken = (userId: string, tokenId: string): string => {
  const payload: RefreshTokenPayload = {
    sub: userId,
    tokenId,
  };

  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
  });
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  return parseJwtPayload<AccessTokenPayload>(decoded);
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
  return parseJwtPayload<RefreshTokenPayload>(decoded);
};

export const getTokenExpiryDate = (token: string): Date => {
  const decoded = jwt.decode(token);
  if (!decoded || typeof decoded === 'string' || !decoded.exp) {
    throw new AppError('Invalid token expiry', 400, 'INVALID_TOKEN_EXPIRY');
  }

  return new Date(decoded.exp * 1000);
};
