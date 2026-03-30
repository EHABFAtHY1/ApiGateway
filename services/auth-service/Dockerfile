FROM node:22-alpine AS base
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services/auth-service/package.json ./services/auth-service/
RUN npm ci --workspace=services/auth-service --ignore-scripts

FROM base AS build
COPY services/auth-service/src ./services/auth-service/src
COPY services/auth-service/tsconfig.json ./services/auth-service/
RUN npm run build -w services/auth-service

FROM node:22-alpine AS production
WORKDIR /app
COPY --from=build /app/services/auth-service/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY services/auth-service/package.json ./package.json
EXPOSE 3001
CMD ["node", "dist/index.js"]
