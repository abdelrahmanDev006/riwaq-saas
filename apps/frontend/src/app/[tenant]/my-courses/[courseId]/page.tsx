import type { Metadata } from "next";
import OwnedCourse from "@/components/OwnedCourse";

export const metadata: Metadata = {
  title: "دوراتي",
  robots: { index: false, follow: false },
};

export default async function OwnedCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <OwnedCourse courseId={courseId} />;
}
