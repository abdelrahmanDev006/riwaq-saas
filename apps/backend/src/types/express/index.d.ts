import { UserRole } from "@riwaq/database";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: UserRole;
        tenantId?: string | null;
        permissions?: string[];
        platformAdminRole?: string | null;
        adminPasskeysEnabled?: boolean;
      };
      tenant?: {
        id: string;
        subdomain: string;
        status: string;
      };
      /** Set by requireTenant middleware — guaranteed non-null after that middleware. */
      tenantId?: string;
      /** Set by requestId middleware. */
      requestId?: string;
    }
  }
}
