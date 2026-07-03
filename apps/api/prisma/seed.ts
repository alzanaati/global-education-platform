/* eslint-disable no-console */
import { CourseStatus, PrismaClient, UserRole, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';

/**
 * Idempotent development seed. Safe to run repeatedly (uses upserts).
 * Creates a super admin, an instructor, a student, a category, and one
 * published course with modules/lessons.
 */
const prisma = new PrismaClient();

const DEV_PASSWORD = 'ChangeMe123!';

async function main(): Promise<void> {
  const passwordHash = await argon2.hash(DEV_PASSWORD, { type: argon2.argon2id });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@gep.local' },
    update: {},
    create: {
      email: 'admin@gep.local',
      emailVerified: true,
      passwordHash,
      firstName: 'Platform',
      lastName: 'Admin',
      status: UserStatus.ACTIVE,
      roles: [UserRole.SUPER_ADMIN],
    },
  });

  const instructor = await prisma.user.upsert({
    where: { email: 'instructor@gep.local' },
    update: {},
    create: {
      email: 'instructor@gep.local',
      emailVerified: true,
      passwordHash,
      firstName: 'Ada',
      lastName: 'Lovelace',
      status: UserStatus.ACTIVE,
      roles: [UserRole.INSTRUCTOR],
    },
  });

  const student = await prisma.user.upsert({
    where: { email: 'student@gep.local' },
    update: {},
    create: {
      email: 'student@gep.local',
      emailVerified: true,
      passwordHash,
      firstName: 'Grace',
      lastName: 'Hopper',
      status: UserStatus.ACTIVE,
      roles: [UserRole.STUDENT],
    },
  });

  const category = await prisma.category.upsert({
    where: { slug: 'computer-science' },
    update: {},
    create: {
      name: 'Computer Science',
      slug: 'computer-science',
      description: 'Programming, algorithms, and systems.',
    },
  });

  const course = await prisma.course.upsert({
    where: { slug: 'intro-to-typescript' },
    update: {},
    create: {
      title: 'Introduction to TypeScript',
      slug: 'intro-to-typescript',
      subtitle: 'Type-safe JavaScript from the ground up',
      description: 'Learn TypeScript fundamentals and build production-ready apps.',
      status: CourseStatus.PUBLISHED,
      publishedAt: new Date(),
      priceCents: 0,
      instructorId: instructor.id,
      categoryId: category.id,
      modules: {
        create: [
          {
            title: 'Getting Started',
            position: 0,
            lessons: {
              create: [
                { title: 'Why TypeScript?', position: 0, isPreview: true, durationSeconds: 300 },
                { title: 'Setting up the toolchain', position: 1, durationSeconds: 480 },
              ],
            },
          },
          {
            title: 'The Type System',
            position: 1,
            lessons: {
              create: [
                { title: 'Primitives and unions', position: 0, durationSeconds: 600 },
                { title: 'Generics', position: 1, durationSeconds: 720 },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: student.id, courseId: course.id } },
    update: {},
    create: { userId: student.id, courseId: course.id },
  });

  console.log('Seed complete:');
  console.log(`  Admin:      ${admin.email} / ${DEV_PASSWORD}`);
  console.log(`  Instructor: ${instructor.email} / ${DEV_PASSWORD}`);
  console.log(`  Student:    ${student.email} / ${DEV_PASSWORD}`);
  console.log(`  Course:     ${course.slug}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
