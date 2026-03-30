import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose, { Document, Schema } from 'mongoose';
import { User } from './models/User';

const MONGO_URI = process.env.MONGO_URI ?? 'mongodb://localhost:27017/api-gateway-demo';

// Inline UserProfile for self-contained seed (avoids cross-service imports)
interface IUserProfile extends Document {
    userId: string;
    name: string;
    email: string;
    team: string;
}
const UserProfile = mongoose.models['UserProfile'] ?? mongoose.model<IUserProfile>(
    'UserProfile',
    new Schema({ userId: String, name: String, email: String, team: String }, { timestamps: true })
);

const seedUsers = [
    {
        email: 'admin@example.com',
        password: '123456',
        role: 'admin' as const,
        permissions: ['users:read', 'users:write', 'reports:read'],
        profile: { name: 'Admin User', team: 'platform' }
    },
    {
        email: 'user@example.com',
        password: '123456',
        role: 'user' as const,
        permissions: ['users:read'],
        profile: { name: 'Regular User', team: 'customer-success' }
    }
];

async function seed() {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    // Clear existing seed data
    await Promise.all([
        User.deleteMany({ email: { $in: seedUsers.map((u) => u.email) } }),
        UserProfile.deleteMany({ email: { $in: seedUsers.map((u) => u.email) } })
    ]);

    for (const seedUser of seedUsers) {
        const passwordHash = await bcrypt.hash(seedUser.password, 10);

        const user = await User.create({
            email: seedUser.email,
            passwordHash,
            role: seedUser.role,
            permissions: seedUser.permissions
        });

        await UserProfile.create({
            userId: String(user._id),
            name: seedUser.profile.name,
            email: seedUser.email,
            team: seedUser.profile.team
        });

        console.log(`  ✓ Created ${seedUser.role}: ${seedUser.email}`);
    }

    console.log(`\nSeeded ${seedUsers.length} users successfully`);
    await mongoose.disconnect();
}

seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
