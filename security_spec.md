# Firestore Security Specification (`useas Courses`)

## 1. Data Invariants
1. Courses, course images, and global site settings can be read publicly for catalog browsing, but only verified admins may create, update, or delete them.
2. Student profiles, course registrations, and learning progress documents contain PII or user-owned state and must never be readable by non-owners (except admins).
3. Every student-owned document (`students`, `registrations`, `progress`) must bind `uid == request.auth.uid` on create and keep `uid`, `createdAt`/`registeredAt`, and `courseId` immutable on update.
4. Registrations and progress records must reference an existing `/courses/{courseId}` document via `exists(...)`.
5. All document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
6. All timestamps (`createdAt`, `updatedAt`, `registeredAt`) must match `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated user attempts to create a course (`courses/c-bad`). -> PERMISSION_DENIED
2. Non-admin authenticated user attempts to update `site_settings/global`. -> PERMISSION_DENIED
3. Unverified email user matching admin email attempts to write `/courses/c1`. -> PERMISSION_DENIED
4. Student A attempts `get` on Student B's `/students/std-b` document. -> PERMISSION_DENIED
5. Student A attempts `list` on `/registrations` without matching `resource.data.uid == request.auth.uid`. -> PERMISSION_DENIED
6. Student A attempts to create `/students/std-a` with `uid: "other-uid"` (Identity Spoofing). -> PERMISSION_DENIED
7. Student A attempts to update `/students/std-a` adding shadow field `isAdmin: true`. -> PERMISSION_DENIED
8. Student A attempts to update `/students/std-a` mutating `createdAt` or `uid`. -> PERMISSION_DENIED
9. Student A attempts to create `/registrations/reg-1` for non-existent `courseId: "missing-course"`. -> PERMISSION_DENIED
10. Student A attempts to create `/progress/p-1` with client-forged `updatedAt` != `request.time`. -> PERMISSION_DENIED
11. Attacker attempts to create `/courses/../../../etc` (ID Poisoning). -> PERMISSION_DENIED
12. Attacker attempts to create `/courses/c1` with a 500KB title string (Resource Poisoning). -> PERMISSION_DENIED
