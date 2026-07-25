import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";

const prisma = new PrismaClient();

export const createCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, description, price, thumbnailUrl } = req.body;
    const tenantId = req.tenant?.id;

    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing" });
      return;
    }

    const course = await prisma.course.create({
      data: {
        title,
        description,
        price,
        thumbnailUrl,
        tenantId,
      },
    });

    res.status(201).json({ message: "Course created successfully", course });
  } catch (error) {
    next(error);
  }
};

export const getCourses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;

    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing" });
      return;
    }

    const courses = await prisma.course.findMany({
      where: {
        tenantId, // Strict Tenant Isolation Enforcement
      },
      include: { modules: { include: { lessons: true } } }
    });

    res.json({ courses });
  } catch (error) {
    next(error);
  }
};

export const createModule = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { courseId } = req.params;
    const { title, order } = req.body;
    const tenantId = req.tenant?.id;

    if (!tenantId) { res.status(403).json({ error: "Missing tenant context" }); return; }

    // 1. Strict Ownership Check: Prevents adding modules to other tenants' courses
    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId } });
    if (!course) { res.status(404).json({ error: "Course not found or unauthorized" }); return; }

    // 2. Create Module
    const newModule = await prisma.module.create({
      data: {
        title,
        order: order || 0,
        courseId,
        tenantId, // Isolated
      }
    });

    res.status(201).json({ message: "Module created", module: newModule });
  } catch (error) { next(error); }
};

export const createLesson = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { moduleId } = req.params;
    const { title, description, videoUrl, isFreePreview, order } = req.body;
    const tenantId = req.tenant?.id;

    if (!tenantId) { res.status(403).json({ error: "Missing tenant context" }); return; }

    // 1. Strict Ownership Check
    const moduleItem = await prisma.module.findFirst({ where: { id: moduleId, tenantId } });
    if (!moduleItem) { res.status(404).json({ error: "Module not found or unauthorized" }); return; }

    // 2. Create Lesson
    const lesson = await prisma.lesson.create({
      data: {
        title,
        description,
        videoUrl, // The S3 Key
        isFreePreview: isFreePreview || false,
        order: order || 0,
        moduleId,
        tenantId, // Isolated
      }
    });

    res.status(201).json({ message: "Lesson created", lesson });
  } catch (error) { next(error); }
};

export const updateCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { courseId } = req.params;
    const { title, description, price, isPublished } = req.body;
    const tenantId = req.tenant?.id;

    if (!tenantId) { res.status(403).json({ error: "Missing tenant context" }); return; }

    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId } });
    if (!course) { res.status(404).json({ error: "Course not found" }); return; }

    const updatedCourse = await prisma.course.update({
      where: { id: course.id },
      data: {
        ...(title && { title }),
        ...(description && { description }),
        ...(price !== undefined && { price }),
      }
    });

    res.json({ message: "Course updated", course: updatedCourse });
  } catch (error) { next(error); }
};
