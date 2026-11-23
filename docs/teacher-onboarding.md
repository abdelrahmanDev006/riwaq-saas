# Teacher onboarding

The teacher dashboard shows an optional setup checklist for `TENANT_ADMIN` accounts that have not published a course. Instructors, students and platform administrators do not load its owner-only data.

The checklist reads existing authenticated endpoints: `/tenant/settings`, `/tenant/stats`, the paginated `/courses` list, and the selected draft's `/courses/:id`. It changes no academy settings, content, payments or publication state. Each action opens the existing editor; the public preview opens in a separate tab.

Progress comes from saved academy data, receiving methods, an unarchived course, a non-deleted lesson with video or text content, and published courses. Receiving methods are optional for free content. Paid courses, independently purchasable modules and independently purchasable lessons include that step in required progress. The server-wide `sellingCourses` count prevents the newest drafts from hiding older published courses. Older APIs without this aggregate fall back to inspecting every course-list page.

Only the optional started/dismissed preferences are kept in browser storage, scoped by academy subdomain and owner ID. Course completion is never stored there. Established academies with published courses do not receive a new checklist. A teacher who used the checklist receives a dismissible completion message after publishing. Missing or failed responses show a retry action rather than a zero-progress claim. Frozen subscriptions link to renewal without blocking the dashboard.

Run the focused checks from `apps/frontend`:

```sh
../../node_modules/.bin/tsx --test src/components/TeacherOnboarding.test.tsx
../../node_modules/.bin/eslint src/components/TeacherOnboarding.tsx src/lib/teacherOnboarding.ts src/components/TeacherOnboarding.test.tsx
```

The deployment is built from the current frontend image with only the onboarding files and its two dashboard insertions changed, preserving the existing release and warning-color fix. No database migration is needed.
