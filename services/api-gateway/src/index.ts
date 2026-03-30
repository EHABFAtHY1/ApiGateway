import 'dotenv/config';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import morgan from 'morgan';
import fs from 'fs';
import path from 'path';
import { createProxyMiddleware } from 'http-proxy-middleware';

const app = express();
const PORT = Number(process.env.API_GATEWAY_PORT ?? 3000);
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL ?? 'http://localhost:3001';
const USERS_SERVICE_URL = process.env.USERS_SERVICE_URL ?? 'http://localhost:3002';
const PUBLIC_KEY_PATH = process.env.PUBLIC_KEY_PATH ?? path.resolve(__dirname, '../../../keys/public.pem');
const JWT_ISSUER = process.env.JWT_ISSUER ?? 'auth-service';
const JWT_AUDIENCE = process.env.JWT_AUDIENCE ?? 'api-gateway-demo';

const publicKey = fs.readFileSync(PUBLIC_KEY_PATH, 'utf8');

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(morgan('dev'));
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'too many requests, try again later' }
  })
);

// ─── Middleware ───────────────────────────────────────────────────────────────
function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.header('authorization');

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'missing bearer token' });
  }

  const token = authHeader.slice(7);

  try {
    const payload = jwt.verify(token, publicKey, {
      algorithms: ['RS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }) as Express.Request['auth'];

    req.auth = payload;
    next();
  } catch (error) {
    return res.status(401).json({
      message: 'invalid or expired token',
      error: error instanceof Error ? error.message : 'unknown error'
    });
  }
}

function authorize(requiredRoles: string[] = [], requiredPermissions: string[] = []) {
  return (req: Request, res: Response, next: NextFunction) => {
    const auth = req.auth;

    if (!auth) {
      return res.status(401).json({ message: 'unauthenticated request' });
    }

    const roleAllowed = requiredRoles.length === 0 || requiredRoles.includes(auth.role);
    const hasAllPermissions = requiredPermissions.every((permission) => auth.permissions.includes(permission));

    if (!roleAllowed || !hasAllPermissions) {
      return res.status(403).json({
        message: 'insufficient permissions',
        requiredRoles,
        requiredPermissions
      });
    }

    next();
  };
}

function withIdentityHeaders(proxyReq: import('http').ClientRequest, req: Request) {
  if (!req.auth) return;
  proxyReq.setHeader('x-user-id', req.auth.sub);
  proxyReq.setHeader('x-user-email', req.auth.email);
  proxyReq.setHeader('x-user-role', req.auth.role);
  proxyReq.setHeader('x-user-permissions', req.auth.permissions.join(','));
}

// ─── Health ───────────────────────────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    service: 'api-gateway',
    status: 'ok',
    routes: ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout', '/api/users/me', '/api/users/admin/report']
  });
});

// ─── Auth routes (no JWT check — auth-service handles it) ─────────────────────
app.use(
  '/api/auth',
  createProxyMiddleware({
    target: AUTH_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: { '^/api/auth': '/auth' }
  })
);

// ─── Users routes ─────────────────────────────────────────────────────────────
app.use(
  '/api/users/me',
  authenticate,
  createProxyMiddleware({
    target: USERS_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: { '^/api': '' },
    on: { proxyReq: withIdentityHeaders }
  })
);

app.use(
  '/api/users/admin/report',
  authenticate,
  authorize(['admin'], ['reports:read']),
  createProxyMiddleware({
    target: USERS_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: { '^/api': '' },
    on: { proxyReq: withIdentityHeaders }
  })
);

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`API Gateway is running on http://localhost:${PORT}`);
});
