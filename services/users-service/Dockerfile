FROM node:22-alpine AS base
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services/users-service/package.json ./services/users-service/
RUN npm ci --workspace=services/users-service --ignore-scripts

FROM base AS build
COPY services/users-service/src ./services/users-service/src
COPY services/users-service/tsconfig.json ./services/users-service/
RUN npm run build -w services/users-service

FROM node:22-alpine AS production
WORKDIR /app
COPY --from=build /app/services/users-service/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY services/users-service/package.json ./package.json
EXPOSE 3002
CMD ["node", "dist/index.js"]
