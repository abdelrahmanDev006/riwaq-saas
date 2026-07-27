FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
COPY packages/database/package*.json ./packages/database/
COPY apps/backend/package*.json ./apps/backend/
RUN npm ci --workspace=packages/database
RUN npm ci --workspace=apps/backend

COPY packages/database ./packages/database
COPY apps/backend ./apps/backend

WORKDIR /app
RUN npm run generate -w @riwaq/database

WORKDIR /app/apps/backend

EXPOSE 4000
CMD ["npx", "tsx", "src/index.ts"]
