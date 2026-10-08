FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY packages/database/package*.json ./packages/database/
COPY apps/backend/package*.json ./apps/backend/
RUN npm ci --workspace=packages/database
RUN npm ci --workspace=apps/backend

COPY packages/database ./packages/database
COPY apps/backend ./apps/backend
COPY scripts/prisma-status.cjs ./scripts/prisma-status.cjs
RUN rm -f apps/backend/.env apps/backend/.env.local apps/backend/.env.test

# Generate Prisma Client (no DB connection required)
RUN npm run generate -w @riwaq/database

# Compile TypeScript to dist/
WORKDIR /app/apps/backend
RUN npx tsc

FROM node:22-alpine
ARG RIWAQ_BUILD_COMMIT=unknown
ARG RIWAQ_BUILD_ID=unknown
LABEL org.opencontainers.image.revision=$RIWAQ_BUILD_COMMIT
LABEL org.opencontainers.image.version=$RIWAQ_BUILD_ID
ENV RIWAQ_BUILD_COMMIT=$RIWAQ_BUILD_COMMIT
ENV RIWAQ_BUILD_ID=$RIWAQ_BUILD_ID
WORKDIR /app

COPY package*.json ./
COPY packages/database/package*.json ./packages/database/
COPY apps/backend/package*.json ./apps/backend/
RUN npm i -g tsx typescript
RUN npm ci --workspace=packages/database --omit=dev
RUN npm ci --workspace=apps/backend --omit=dev

COPY packages/database ./packages/database
COPY apps/backend ./apps/backend
COPY scripts/prisma-status.cjs ./scripts/prisma-status.cjs
RUN rm -f apps/backend/.env apps/backend/.env.local apps/backend/.env.test
COPY --from=builder /app/apps/backend/dist ./apps/backend/dist
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

WORKDIR /app/apps/backend
RUN chmod +x docker-entrypoint.sh

EXPOSE 4000
ENTRYPOINT ["./docker-entrypoint.sh"]
