# API Gateway + Auth + Authorization Demo

A minimal TypeScript microservices demo that implements the core API Gateway ideas from system design articles:

- single entry point for clients
- request routing to downstream services
- JWT authentication at the gateway
- role/permission authorization at the gateway
- RSA public/private key flow with `RS256`
- identity propagation from gateway to internal services
- rate limiting and basic hardening

## Architecture

```text
Client
  |
  v
API Gateway :3000
  |- /api/auth/*  ----------> Auth Service :3001
  |- /api/users/* ---------> Users Service :3002

Auth Service signs JWT with PRIVATE KEY
API Gateway verifies JWT with PUBLIC KEY
Users Service trusts the Gateway and reads forwarded identity headers
```

## Why public/private keys here?

- `private.pem` stays with the **Auth Service** only.
- `public.pem` is shared with the **API Gateway** for token verification.
- This is better than sharing one symmetric secret across many services.

## Project structure

```text
api-gateway-rsa-demo/
├── keys/
├── scripts/
│   └── generate-keys.js
├── services/
│   ├── api-gateway/
│   ├── auth-service/
│   └── users-service/
├── package.json
└── README.md
```

## Demo credentials

```text
admin@example.com / 123456
user@example.com  / 123456
```

## Run locally

### 1) Install dependencies

```bash
npm install
```

### 2) Generate RSA keys

```bash
npm run generate:keys
```

This creates:

- `keys/private.pem`
- `keys/public.pem`

### 3) Start all services

```bash
npm run dev
```

## Services and ports

- API Gateway: `http://localhost:3000`
- Auth Service: `http://localhost:3001`
- Users Service: `http://localhost:3002`

## Request flow

### Login through the gateway

```bash
curl --request POST 'http://localhost:3000/api/auth/login' \
  --header 'Content-Type: application/json' \
  --data-raw '{
    "email": "admin@example.com",
    "password": "123456"
  }'
```

### Read current user profile through the gateway

```bash
curl --request GET 'http://localhost:3000/api/users/me' \
  --header 'Authorization: Bearer YOUR_ACCESS_TOKEN'
```

### Read admin-only report through the gateway

```bash
curl --request GET 'http://localhost:3000/api/users/admin/report' \
  --header 'Authorization: Bearer YOUR_ACCESS_TOKEN'
```

## What the gateway is doing

### Authentication

The gateway verifies the JWT with the public key:

- algorithm: `RS256`
- issuer: `auth-service`
- audience: `api-gateway-demo`

### Authorization

The gateway checks:

- roles like `admin`
- permissions like `reports:read`

### Routing

The gateway forwards traffic:

- `/api/auth/*` to Auth Service
- `/api/users/*` to Users Service

### Identity propagation

After successful verification, the gateway forwards:

- `x-user-id`
- `x-user-email`
- `x-user-role`
- `x-user-permissions`

## Production notes

For a real project, you would usually add:

- refresh tokens with secure storage
- service-to-service authentication
- centralized logging and tracing
- Redis rate limiting
- JWKS endpoint for key rotation
- API versioning
- request/response validation
- Docker and orchestration

## Suggested next step

Turn this into NestJS by splitting the same responsibilities into:

- `AuthModule`
- `GatewayModule`
- `JwtAuthGuard`
- `RolesGuard`
- `PermissionsGuard`
- shared config package for RSA and JWT settings
# ApiGateway
