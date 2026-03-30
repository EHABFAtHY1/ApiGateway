import 'dotenv/config';
import cors from 'cors';
import express, { Request, Response } from 'express';
import morgan from 'morgan';
import { connectDB } from './db';
import { UserProfile } from './models/UserProfile';

const app = express();
const PORT = Number(process.env.USERS_SERVICE_PORT ?? 3002);

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// ─── Health ──────────────────────────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
  res.json({ service: 'users-service', status: 'ok' });
});

// ─── GET /users/me ────────────────────────────────────────────────────────────
app.get('/users/me', async (req: Request, res: Response) => {
  const userId = req.header('x-user-id');
  const role = req.header('x-user-role');
  const permissions = req.header('x-user-permissions')?.split(',').filter(Boolean) ?? [];

  if (!userId) {
    return res.status(401).json({ message: 'missing propagated identity from gateway' });
  }

  const profile = await UserProfile.findOne({ userId }).lean();

  if (!profile) {
    return res.status(404).json({ message: 'user profile not found' });
  }

  return res.json({
    profile: {
      id: profile.userId,
      name: profile.name,
      email: profile.email,
      team: profile.team
    },
    authContext: { role, permissions }
  });
});

// ─── GET /users/admin/report ──────────────────────────────────────────────────
app.get('/users/admin/report', async (req: Request, res: Response) => {
  const role = req.header('x-user-role');

  if (role !== 'admin') {
    return res.status(403).json({ message: 'admin role required' });
  }

  const [totalUsers, profiles] = await Promise.all([
    UserProfile.countDocuments(),
    UserProfile.find().lean()
  ]);

  const activeTeams = [...new Set(profiles.map((p) => p.team))];

  return res.json({ totalUsers, activeTeams });
});

// ─── Bootstrap ───────────────────────────────────────────────────────────────
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Users service is running on http://localhost:${PORT}`);
  });
});
