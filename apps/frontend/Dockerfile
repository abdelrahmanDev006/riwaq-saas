FROM node:22-alpine
ARG RIWAQ_BUILD_COMMIT=unknown
ARG RIWAQ_BUILD_ID=unknown
LABEL org.opencontainers.image.revision=$RIWAQ_BUILD_COMMIT
LABEL org.opencontainers.image.version=$RIWAQ_BUILD_ID
WORKDIR /app
COPY package*.json ./
COPY packages/database/package*.json ./packages/database/
COPY apps/frontend/package*.json ./apps/frontend/
RUN npm ci --workspace=apps/frontend

COPY apps/frontend ./apps/frontend

WORKDIR /app/apps/frontend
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
CMD ["node", "--require", "./scripts/validate-ssr-runtime.cjs", ".next/standalone/apps/frontend/server.js"]
