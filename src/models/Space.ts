import { InferSchemaType, Schema, model } from 'mongoose';
import { SPACE_ROLES } from '../constants/roles';

const memberSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: SPACE_ROLES,
      default: 'viewer',
      required: true,
    },
  },
  {
    _id: false,
  },
);

const spaceSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z0-9_\-]{2,20}$/,
    },
    description: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
      index: true,
    },
    isCompanyDoc: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: {
      type: [memberSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

spaceSchema.index({ createdBy: 1 });
spaceSchema.index({ 'members.user': 1 });

export type SpaceDocument = InferSchemaType<typeof spaceSchema>;
export const Space = model('Space', spaceSchema);
