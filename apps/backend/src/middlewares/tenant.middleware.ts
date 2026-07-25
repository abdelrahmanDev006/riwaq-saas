import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";

const prisma = new PrismaClient();

export const resolveTenant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const subdomain = req.headers["x-tenant-subdomain"] as string;
    
    if (!subdomain) {
      res.status(400).json({ error: "Tenant subdomain missing in request header" });
      return;
    }
    
    const tenant = await prisma.tenant.findUnique({
      where: { subdomain },
    });
    
    if (!tenant || tenant.status !== "ACTIVE") {
      res.status(403).json({ error: "Tenant not found or inactive" });
      return;
    }
    
    req.tenant = {
      id: tenant.id,
      subdomain: tenant.subdomain,
    };
    
    next();
  } catch (error) {
    next(error);
  }
};
