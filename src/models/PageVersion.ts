import { InferSchemaType, Schema, model } from 'mongoose';

const pageVersionSchema = new Schema(
  {
    page: {
      type: Schema.Types.ObjectId,
      ref: 'Page',
      required: true,
      index: true,
    },
    space: {
      type: Schema.Types.ObjectId,
      ref: 'Space',
      required: true,
      index: true,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
    content: {
      type: String,
      default: '',
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    changedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changeSummary: {
      type: String,
      default: '',
      maxlength: 280,
    },
  },
  {
    timestamps: true,
  },
);

pageVersionSchema.index({ page: 1, versionNumber: -1 }, { unique: true });
pageVersionSchema.index({ page: 1, createdAt: -1 });

export type PageVersionDocument = InferSchemaType<typeof pageVersionSchema>;
export const PageVersion = model('PageVersion', pageVersionSchema);
