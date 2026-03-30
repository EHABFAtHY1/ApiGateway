import mongoose from 'mongoose';

const MONGO_URI = process.env.MONGO_URI ?? 'mongodb://localhost:27017/api-gateway-demo';

export async function connectDB(): Promise<void> {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('[users-service] MongoDB connected');
    } catch (err) {
        console.error('[users-service] MongoDB connection failed:', err);
        process.exit(1);
    }
}
