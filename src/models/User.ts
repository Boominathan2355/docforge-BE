import { InferSchemaType, Schema, model } from 'mongoose';
import { GLOBAL_ROLES } from '../constants/roles';

const userSchema = new Schema(
	{
		username: {
			type: String,
			required: true,
			unique: true,
			lowercase: true,
			trim: true,
			minlength: 2,
			maxlength: 60,
		},
		name: {
			type: String,
			required: true,
			trim: true,
			minlength: 2,
			maxlength: 120,
		},
		email: {
			type: String,
			unique: true,
			sparse: true,
			lowercase: true,
			trim: true,
			maxlength: 255,
		},
		passwordHash: {
			type: String,
			required: true,
			minlength: 60,
		},
		role: {
			type: String,
			enum: GLOBAL_ROLES,
			default: 'MEMBER',
			required: true,
		},
		isActive: {
			type: Boolean,
			default: true,
			required: true,
		},
		groupIds: {
			type: [String],
			default: [],
		},
	},
	{
		timestamps: true,
	},
);

export type UserDocument = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);

