import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type { HydratedDocument } from 'mongoose';
import type { GlobalRole } from '../constants/roles';
import { RefreshToken, User } from '../models';
import type { UserDocument } from '../models/User';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';
import { sha256 } from '../utils/hash';
import { getTokenExpiryDate, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';

interface SessionContext {
  ipAddress?: string;
  userAgent?: string;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface SignupInput {
  username: string;
  name?: string;
  email?: string;
  password: string;
  role?: GlobalRole;
}

export interface LoginInput {
  username: string;
  password: string;
}

import { recordAuditLog } from './audit.service';

const toAuthUser = (user: HydratedDocument<UserDocument>): AuthUser => {
  return {
    id: user._id.toString(),
    username: user.username,
    name: user.name,
    email: user.email ?? undefined,
    role: user.role,
    groupIds: user.groupIds ?? [],
    isActive: user.isActive,
  };
};

const issueTokensForUser = async (
  user: HydratedDocument<UserDocument>,
  context: SessionContext,
): Promise<AuthTokens> => {
  const tokenId = crypto.randomUUID();
  const authUser = toAuthUser(user);
  const accessToken = signAccessToken(authUser);
  const refreshToken = signRefreshToken(authUser.id, tokenId);

  await RefreshToken.create({
    user: user._id,
    tokenId,
    tokenHash: sha256(refreshToken),
    expiresAt: getTokenExpiryDate(refreshToken),
    userAgent: context.userAgent ?? '',
    ipAddress: context.ipAddress ?? '',
  });

  return {
    accessToken,
    refreshToken,
  };
};

export const signup = async (input: SignupInput, context: SessionContext): Promise<AuthResponse> => {
  const normalizedUsername = input.username.trim().toLowerCase();
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : undefined;

  const existingUser = await User.findOne(
    normalizedEmail
      ? { $or: [{ username: normalizedUsername }, { email: normalizedEmail }] }
      : { username: normalizedUsername },
  );
  if (existingUser) {
    throw new AppError('Username or email is already registered', 409, 'AUTH_USER_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    username: normalizedUsername,
    name: input.name?.trim() || input.username.trim(),
    ...(normalizedEmail ? { email: normalizedEmail } : {}),
    passwordHash,
    role: input.role ?? 'MEMBER',
    isActive: true,
  });

  await recordAuditLog({
    actorId: user._id.toString(),
    action: 'user.create',
    resourceType: 'user',
    resourceId: user._id.toString(),
    before: null,
    after: {
      username: user.username,
      name: user.name,
      email: user.email ?? null,
      role: user.role,
      isActive: user.isActive,
    },
    ip: context.ipAddress ?? '',
  });

  const tokens = await issueTokensForUser(user, context);
  return {
    user: toAuthUser(user),
    tokens,
  };
};

export const bootstrapSuperAdmin = async (
  input: Omit<SignupInput, 'role'>,
  context: SessionContext,
): Promise<AuthResponse> => {
  const existingSuperAdmin = await User.exists({ role: 'SUPER_ADMIN' });
  if (existingSuperAdmin) {
    throw new AppError('A Super Admin already exists', 409, 'SUPER_ADMIN_EXISTS');
  }

  return signup({ ...input, role: 'SUPER_ADMIN' }, context);
};

export const login = async (input: LoginInput, context: SessionContext): Promise<AuthResponse> => {
  const normalizedIdentifier = input.username.trim().toLowerCase();
  const user = await User.findOne({
    $or: [{ username: normalizedIdentifier }, { email: normalizedIdentifier }],
  });

  if (!user) {
    throw new AppError('Invalid credentials', 401, 'AUTH_INVALID_CREDENTIALS');
  }

  if (user.isActive === false) {
    throw new AppError('User account is deactivated', 403, 'AUTH_USER_DEACTIVATED');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', 401, 'AUTH_INVALID_CREDENTIALS');
  }

  const tokens = await issueTokensForUser(user, context);
  return {
    user: toAuthUser(user),
    tokens,
  };
};

export const refreshSession = async (
  refreshToken: string,
  context: SessionContext,
): Promise<AuthResponse> => {
  const payload = verifyRefreshToken(refreshToken);
  const tokenHash = sha256(refreshToken);

  const tokenRecord = await RefreshToken.findOne({
    tokenId: payload.tokenId,
    tokenHash,
    revokedAt: null,
  });

  if (!tokenRecord || tokenRecord.expiresAt.getTime() <= Date.now()) {
    throw new AppError('Refresh token is invalid or expired', 401, 'AUTH_REFRESH_INVALID');
  }

  const user = await User.findById(tokenRecord.user);
  if (!user || user.isActive === false) {
    throw new AppError('User no longer exists or is deactivated', 401, 'AUTH_USER_NOT_FOUND');
  }

  tokenRecord.revokedAt = new Date();
  await tokenRecord.save();

  const tokens = await issueTokensForUser(user, context);
  return {
    user: toAuthUser(user),
    tokens,
  };
};

export const logout = async (refreshToken: string): Promise<void> => {
  const tokenHash = sha256(refreshToken);
  await RefreshToken.updateOne(
    {
      tokenHash,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
  );
};

export const getCurrentUser = async (userId: string): Promise<AuthUser> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'AUTH_USER_NOT_FOUND');
  }

  return toAuthUser(user);
};
