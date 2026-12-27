import { z } from 'zod';
import { GLOBAL_ROLES } from '../constants/roles';

export const signupBodySchema = z.object({
  username: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(255).optional(),
  password: z.string().min(8).max(72),
  role: z.enum(GLOBAL_ROLES).optional(),
});

export const loginBodySchema = z.object({
  username: z.string().trim().min(2).max(255),
  password: z.string().min(8).max(72),
});

export const refreshBodySchema = z.object({
  refreshToken: z.string().min(20),
});

export const logoutBodySchema = z.object({
  refreshToken: z.string().min(20),
});
