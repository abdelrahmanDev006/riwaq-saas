FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
COPY packages/database/package*.json ./packages/database/
COPY apps/frontend/package*.json ./apps/frontend/
RUN npm ci --workspace=apps/frontend

COPY packages/database/plan-prices.json ./packages/database/plan-prices.json
COPY apps/frontend ./apps/frontend

WORKDIR /app/apps/frontend
ARG RIWAQ_RELEASE_COMMIT=unknown
ARG RIWAQ_RELEASE_BUILD=unknown
LABEL org.opencontainers.image.revision=$RIWAQ_RELEASE_COMMIT org.opencontainers.image.version=$RIWAQ_RELEASE_BUILD
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_ROOT_DOMAIN
ARG NEXT_PUBLIC_STORAGE_BASE_URL
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_ROOT_DOMAIN=$NEXT_PUBLIC_ROOT_DOMAIN
ENV NEXT_PUBLIC_STORAGE_BASE_URL=$NEXT_PUBLIC_STORAGE_BASE_URL
ENV NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID
RUN rm -f .env.local .env
RUN npm run build
RUN cp -R .next/static .next/standalone/apps/frontend/.next/static
RUN cp -R public .next/standalone/apps/frontend/public

EXPOSE 3000
ENV HOSTNAME=0.0.0.0
CMD ["node", ".next/standalone/apps/frontend/server.js"]
