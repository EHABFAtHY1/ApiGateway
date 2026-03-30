FROM node:22-alpine AS base
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services/api-gateway/package.json ./services/api-gateway/
RUN npm ci --workspace=services/api-gateway --ignore-scripts

FROM base AS build
COPY services/api-gateway/src ./services/api-gateway/src
COPY services/api-gateway/tsconfig.json ./services/api-gateway/
RUN npm run build -w services/api-gateway

FROM node:22-alpine AS production
WORKDIR /app
COPY --from=build /app/services/api-gateway/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY services/api-gateway/package.json ./package.json
EXPOSE 3000
CMD ["node", "dist/index.js"]
