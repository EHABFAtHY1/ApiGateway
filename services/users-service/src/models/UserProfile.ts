import mongoose, { Document, Schema } from 'mongoose';

export interface IUserProfile extends Document {
    userId: string;
    name: string;
    email: string;
    team: string;
}

const UserProfileSchema = new Schema<IUserProfile>(
    {
        userId: { type: String, required: true, unique: true, index: true },
        name: { type: String, required: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        team: { type: String, required: true }
    },
    { timestamps: true }
);

export const UserProfile = mongoose.model<IUserProfile>('UserProfile', UserProfileSchema);
