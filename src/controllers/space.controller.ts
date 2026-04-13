import type { RequestHandler } from 'express';
import {
  createSpace,
  deleteSpace,
  getSpaceById,
  listSpaces,
  removeSpaceMember,
  updateSpace,
  upsertSpaceMember,
} from '../services/space.service';
import type { AuthenticatedRequest } from '../types/http';
import { asyncHandler } from '../utils/asyncHandler';

export const listSpacesController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const spaces = await listSpaces(authRequest.user);
  res.status(200).json({ spaces });
});

export const createSpaceController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const space = await createSpace(req.body, authRequest.user);
  res.status(201).json({ space });
});

export const getSpaceController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const space = await getSpaceById(req.params.spaceId, authRequest.user);
  res.status(200).json({ space });
});

export const updateSpaceController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const space = await updateSpace(req.params.spaceId, req.body, authRequest.user);
  res.status(200).json({ space });
});

export const deleteSpaceController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  await deleteSpace(req.params.spaceId, authRequest.user);
  res.status(204).send();
});

export const addMemberController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const space = await upsertSpaceMember(req.params.spaceId, req.body, authRequest.user);
  res.status(200).json({ space });
});

export const updateMemberController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const space = await upsertSpaceMember(
    req.params.spaceId,
    {
      userId: req.params.memberId,
      role: req.body.role,
    },
    authRequest.user,
  );
  res.status(200).json({ space });
});

export const removeMemberController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  await removeSpaceMember(req.params.spaceId, req.params.memberId, authRequest.user);
  res.status(204).send();
});
