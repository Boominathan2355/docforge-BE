import { InferSchemaType, Schema, model } from 'mongoose';
import { RESOURCE_ROLES } from '../constants/roles';

export const SUBJECT_TYPES = ['user', 'group'] as const;
export const RESOURCE_TYPES = ['project', 'product', 'space', 'page'] as const;
export const GRANT_EFFECTS = ['allow', 'deny'] as const;

export type SubjectType = (typeof SUBJECT_TYPES)[number];
export type ResourceType = (typeof RESOURCE_TYPES)[number];
export type GrantEffect = (typeof GRANT_EFFECTS)[number];

const permissionGrantSchema = new Schema(
  {
    subjectType: {
      type: String,
      enum: SUBJECT_TYPES,
      required: true,
    },
    subjectId: {
      type: String,
      required: true,
      trim: true,
    },
    resourceType: {
      type: String,
      enum: RESOURCE_TYPES,
      required: true,
    },
    resourceId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    role: {
      type: String,
      enum: RESOURCE_ROLES,
      required: true,
    },
    effect: {
      type: String,
      enum: GRANT_EFFECTS,
      default: 'allow',
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

permissionGrantSchema.index({ resourceType: 1, resourceId: 1, subjectType: 1, subjectId: 1 });
permissionGrantSchema.index({ subjectType: 1, subjectId: 1 });

export type PermissionGrantDocument = InferSchemaType<typeof permissionGrantSchema>;
export const PermissionGrant = model('PermissionGrant', permissionGrantSchema);
