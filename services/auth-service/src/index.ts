import 'dotenv/config';
import cors from 'cors';
import express, { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import morgan from 'morgan';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import { connectDB } from './db';
import { User } from './models/User';
import { RefreshToken } from './models/RefreshToken';

const app = express();
const PORT = Number(process.env.AUTH_SERVICE_PORT ?? 3001);
const PRIVATE_KEY_PATH = process.env.PRIVATE_KEY_PATH ?? path.resolve(__dirname, '../../../keys/private.pem');
const JWT_ISSUER = process.env.JWT_ISSUER ?? 'auth-service';
const JWT_AUDIENCE = process.env.JWT_AUDIENCE ?? 'api-gateway-demo';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '15m';
const JWT_KID = process.env.JWT_KID ?? 'demo-rsa-key-1';
const REFRESH_TOKEN_EXPIRES_DAYS = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS ?? 7);

const privateKey = fs.readFileSync(PRIVATE_KEY_PATH, 'utf8');

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(morgan('dev'));
app.use(cookieParser());

// ─── Health ──────────────────────────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
  res.json({ service: 'auth-service', status: 'ok' });
});

// ─── Login ───────────────────────────────────────────────────────────────────
app.post('/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    return res.status(400).json({ message: 'email and password are required' });
  }

  const user = await User.findOne({ email: email.toLowerCase() }).lean();

  if (!user) {
    return res.status(401).json({ message: 'invalid credentials' });
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    return res.status(401).json({ message: 'invalid credentials' });
  }

  const accessToken = jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      permissions: user.permissions
    },
    privateKey as jwt.Secret,
    {
      algorithm: 'RS256',
      expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      keyid: JWT_KID
    } as jwt.SignOptions
  );

  // Create refresh token
  const rawToken = crypto.randomBytes(64).toString('hex');
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_DAYS);

  await RefreshToken.create({
    token: rawToken,
    userId: String(user._id),
    expiresAt
  });

  res.cookie('refreshToken', rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    expires: expiresAt
  });

  return res.json({
    accessToken,
    tokenType: 'Bearer',
    expiresIn: JWT_EXPIRES_IN,
    user: {
      id: String(user._id),
      email: user.email,
      role: user.role,
      permissions: user.permissions
    }
  });
});

// ─── Refresh ─────────────────────────────────────────────────────────────────
app.post('/auth/refresh', async (req: Request, res: Response) => {
  const rawToken = req.cookies?.refreshToken as string | undefined;

  if (!rawToken) {
    return res.status(401).json({ message: 'refresh token cookie missing' });
  }

  const stored = await RefreshToken.findOne({ token: rawToken }).lean();

  if (!stored || stored.revoked || stored.expiresAt < new Date()) {
    return res.status(401).json({ message: 'invalid or expired refresh token' });
  }

  const user = await User.findById(stored.userId).lean();
  if (!user) {
    return res.status(401).json({ message: 'user not found' });
  }

  // Rotate: revoke old token
  await RefreshToken.updateOne({ _id: stored._id }, { $set: { revoked: true } });

  const accessToken = jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      permissions: user.permissions
    },
    privateKey as jwt.Secret,
    {
      algorithm: 'RS256',
      expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      keyid: JWT_KID
    } as jwt.SignOptions
  );

  // Issue new refresh token
  const newRawToken = crypto.randomBytes(64).toString('hex');
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_DAYS);

  await RefreshToken.create({ token: newRawToken, userId: String(user._id), expiresAt });

  res.cookie('refreshToken', newRawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    expires: expiresAt
  });

  return res.json({ accessToken, tokenType: 'Bearer', expiresIn: JWT_EXPIRES_IN });
});

// ─── Logout ──────────────────────────────────────────────────────────────────
app.post('/auth/logout', async (req: Request, res: Response) => {
  const rawToken = req.cookies?.refreshToken as string | undefined;

  if (rawToken) {
    await RefreshToken.updateOne({ token: rawToken }, { $set: { revoked: true } });
  }

  res.clearCookie('refreshToken');
  return res.json({ message: 'logged out' });
});

// ─── Bootstrap ───────────────────────────────────────────────────────────────
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Auth service is running on http://localhost:${PORT}`);
  });
});
