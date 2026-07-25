import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { PrismaClient } from "@riwaq/database";
import { env } from "../config/env";

const prisma = new PrismaClient();

export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password, firstName, lastName, subdomain, plan } = req.body;
    
    // Check if the request is coming from a specific tenant subdomain
    const tenantSubdomain = req.headers["x-tenant-subdomain"] as string | undefined;

    // 1. Check if user already exists (Globally, or by tenant if we allow same email across tenants)
    // For simplicity and security, we enforce unique emails per tenant.
    const existingUser = await prisma.user.findFirst({
      where: { email }
    });

    if (existingUser && existingUser.tenant?.subdomain === tenantSubdomain) {
      res.status(400).json({ error: "Email already in use for this academy." });
      return;
    }
    
    // Hash the password securely
    const passwordHash = await bcrypt.hash(password, 10);

    let user;

    if (tenantSubdomain) {
      // Flow A: Student registering on a specific academy subdomain (e.g., ahmed.riwaq.com)
      const tenant = await prisma.tenant.findUnique({ where: { subdomain: tenantSubdomain } });
      if (!tenant) {
        res.status(404).json({ error: "Academy not found." });
        return;
      }

      user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          role: "STUDENT",
          tenantId: tenant.id
        }
      });
    } else {
      // Flow B: Teacher registering on the root domain (e.g., riwaq.com)
      // This automatically creates a new Tenant (Academy) for them.
      if (!subdomain) {
         res.status(400).json({ error: "Subdomain is required to create a new Academy." });
         return;
      }

      const existingTenant = await prisma.tenant.findUnique({ where: { subdomain } });
      if (existingTenant) {
         res.status(400).json({ error: "Academy subdomain is already taken." });
         return;
      }

      // Atomic transaction to create Tenant and User
      user = await prisma.$transaction(async (tx) => {
        const newTenant = await tx.tenant.create({
          data: {
            name: `أكاديمية ${firstName}`, // Default name, can be changed later
            subdomain,
            plan: plan || "PRO" // Use passed plan or default to PRO
          }
        });

        return tx.user.create({
          data: {
            email,
            passwordHash,
            firstName,
            lastName,
            role: "TENANT_ADMIN",
            tenantId: newTenant.id
          }
        });
      });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, tenantId: user.tenantId },
      env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({ message: "Registration successful", token, role: user.role });
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = req.body;
    const tenantSubdomain = req.headers["x-tenant-subdomain"] as string | undefined;

    let user;
    
    if (tenantSubdomain) {
      // Find user bound to this tenant (Student) or the Admin themselves
      user = await prisma.user.findFirst({
        where: { email, tenant: { subdomain: tenantSubdomain } },
        include: { tenant: true }
      });
    } else {
      // Find user on root domain (Super Admin, or Teachers logging in centrally)
      user = await prisma.user.findFirst({
        where: { email },
        include: { tenant: true }
      });
    }

    if (!user) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    // Verify Password Hash
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, tenantId: user.tenantId },
      env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({ message: "Login successful", token, role: user.role, tenantId: user.tenantId, subdomain: user.tenant?.subdomain });
  } catch (error) {
    next(error);
  }
};
