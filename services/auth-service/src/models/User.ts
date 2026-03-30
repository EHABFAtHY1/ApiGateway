import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
    email: string;
    passwordHash: string;
    role: 'admin' | 'user';
    permissions: string[];
}

const UserSchema = new Schema<IUser>(
    {
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        passwordHash: { type: String, required: true },
        role: { type: String, enum: ['admin', 'user'], default: 'user' },
        permissions: { type: [String], default: [] }
    },
    { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
