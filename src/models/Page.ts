import { InferSchemaType, Schema, model } from 'mongoose';

const pageSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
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
    space: {
      type: Schema.Types.ObjectId,
      ref: 'Space',
      required: true,
      index: true,
    },
    parentPage: {
      type: Schema.Types.ObjectId,
      ref: 'Page',
      default: null,
      index: true,
    },
    path: {
      type: String,
      required: true,
      default: '/',
      index: true,
    },
    depth: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    version: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

pageSchema.index({ space: 1, parentPage: 1, title: 1 });
pageSchema.index({ space: 1, path: 1 });
pageSchema.index({ title: 'text', content: 'text' });

export type PageDocument = InferSchemaType<typeof pageSchema>;
export const Page = model('Page', pageSchema);
