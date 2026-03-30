import mongoose, { Document, Schema } from 'mongoose';

export interface IRefreshToken extends Document {
    token: string;
    userId: string;
    expiresAt: Date;
    revoked: boolean;
}

const RefreshTokenSchema = new Schema<IRefreshToken>(
    {
        token: { type: String, required: true, unique: true, index: true },
        userId: { type: String, required: true, index: true },
        expiresAt: { type: Date, required: true },
        revoked: { type: Boolean, default: false }
    },
    { timestamps: true }
);

// Auto-delete expired tokens from MongoDB
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model<IRefreshToken>('RefreshToken', RefreshTokenSchema);
