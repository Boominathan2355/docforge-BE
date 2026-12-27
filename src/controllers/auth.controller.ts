import type { RequestHandler } from 'express';
import {
  bootstrapSuperAdmin,
  getCurrentUser,
  login,
  logout,
  refreshSession,
  signup,
} from '../services/auth.service';
import type { AuthenticatedRequest } from '../types/http';
import { asyncHandler } from '../utils/asyncHandler';

const buildSessionContext = (request: AuthenticatedRequest | Parameters<RequestHandler>[0]) => {
  return {
    ipAddress: request.ip,
    userAgent: request.get('user-agent') ?? '',
  };
};

export const signupController: RequestHandler = asyncHandler(async (req, res) => {
  const response = await signup(req.body, buildSessionContext(req));
  res.status(201).json(response);
});

export const bootstrapSuperAdminController: RequestHandler = asyncHandler(async (req, res) => {
  const response = await bootstrapSuperAdmin(req.body, buildSessionContext(req));
  res.status(201).json(response);
});

export const loginController: RequestHandler = asyncHandler(async (req, res) => {
  const response = await login(req.body, buildSessionContext(req));
  res.status(200).json(response);
});

export const refreshController: RequestHandler = asyncHandler(async (req, res) => {
  const response = await refreshSession(req.body.refreshToken, buildSessionContext(req));
  res.status(200).json(response);
});

export const logoutController: RequestHandler = asyncHandler(async (req, res) => {
  await logout(req.body.refreshToken);
  res.status(204).send();
});

export const meController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const user = await getCurrentUser(authRequest.user.id);
  res.status(200).json({ user });
});
