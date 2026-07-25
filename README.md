# 🚀 Riwaq (رواق) - Enterprise B2B EdTech SaaS

**Riwaq** is a robust, scalable, and highly secure B2B Multi-Tenant E-Learning SaaS platform. It empowers independent teachers and academies to subscribe, launch their own fully-isolated educational environments under custom subdomains (e.g., `ahmed.riwaq.com`), and deliver premium video courses to their students with state-of-the-art anti-piracy protections.

---

## 💻 Tech Stack Overview
The platform is engineered as a modern, high-performance Monorepo (using NPM Workspaces) ensuring seamless package sharing and strict typing across the entire stack.

### Backend Infrastructure
- **Runtime & Framework:** Node.js, Express.js (v5)
- **Language:** Strict TypeScript (No `any` policy)
- **Database & ORM:** PostgreSQL + Prisma ORM
- **Caching & Queues:** Redis, BullMQ (for asynchronous background jobs)
- **Cloud Storage:** AWS S3 / Cloudflare R2 (Direct Presigned URLs for zero-bottleneck uploads)
- **Security:** Helmet, CORS, JWT-based RBAC, Strict Tenant Isolation middleware

### Frontend Application
- **Framework:** Next.js 15 (App Router)
- **Styling:** Tailwind CSS (v4) with Native RTL (Logical Properties)
- **Design Language:** Premium Dark Mode, Advanced Glassmorphism, Cairo Typography
- **Data Fetching:** Axios

---

## ✨ Core Platform Features

1. **Strict Multi-Tenancy (Database & Storage)**
   - Every academy is logically isolated in a shared PostgreSQL database using enforced `tenantId` mapping in Prisma `$transaction` pipelines.
   - S3 Storage isolation strictly prefixes uploads: `tenants/{tenantId}/...`

2. **Dynamic Subdomain Routing (Edge Middleware)**
   - Vercel Edge Middleware seamlessly intercepts and rewrites wildcard subdomains (`*.riwaq.com`) dynamically without affecting the root domain.

3. **Secure Video Player (Anti-Piracy Engine)**
   - Protects educational content by generating extremely short-lived (60 mins) S3 Presigned GET URLs.
   - Requires rigorous DB-level validation of an active `Enrollment` status before any stream is initialized.
   - Custom video player UI overlaid with dynamic CSS tracking watermarks.

4. **Teacher Course Builder Dashboard**
   - A breathtaking Glassmorphism interface for Tenant Admins (Teachers) to dynamically build Module/Lesson hierarchies.
   - Includes real-time progress bars for heavy `.mp4` uploads piped directly to AWS S3.

5. **Super Admin Command Center**
   - A highly restricted root-domain dashboard (`/admin`) for SaaS owners to view global revenue metrics and suspend/activate academies instantly.

---

## 🛠️ Quick-Start Guide (Local Development)

### Prerequisites
- Node.js >= 20.x
- PostgreSQL Server
- Redis Server

### 1. Installation
Clone the repository and install all monorepo dependencies:
```bash
git clone https://github.com/your-org/riwaq.git
cd riwaq
npm install
```

### 2. Environment Configuration
Create a `.env` file in `apps/backend/` and `packages/database/`:
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/riwaq?schema=public"
JWT_SECRET="your_super_secret_key"
AWS_ACCESS_KEY_ID="your_aws_key"
AWS_SECRET_ACCESS_KEY="your_aws_secret"
AWS_S3_BUCKET="riwaq-storage"
AWS_REGION="us-east-1"
```

### 3. Database Initialization
Push the schema to your local database:
```bash
npm run generate -w @riwaq/database
npm run db:push -w @riwaq/database
```

### 4. Run Development Servers
Boot up both the Backend API (Port 4000) and Frontend App (Port 3000) concurrently:
```bash
npm run dev
```
- **Super Admin Root:** `http://localhost:3000/admin`
- **Tenant Academy:** `http://[tenant].localhost:3000`

---

## 🌍 Production Deployment

Riwaq is built for horizontal scalability. For detailed DevOps configurations, see the internal `deployment_guide.md`.

**High-Level Strategy:**
1. **Frontend:** Deployed to **Vercel** configured with a Wildcard DNS (`*.riwaq.com`) to enable flawless edge routing.
2. **Backend & DB:** Dockerized via `docker-compose.yml` on a robust Linux VPS (Ubuntu).
3. **Nginx:** Configured as a high-performance reverse proxy handling heavy `client_max_body_size` parameters for unthrottled course uploads.

---

*Architected with absolute security, scalability, and premium UI standards in mind.*
