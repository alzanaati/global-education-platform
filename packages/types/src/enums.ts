/**
 * Canonical enums shared between the API and web client.
 * These MUST stay in sync with the Prisma schema. When a value is added here,
 * add it to the corresponding Prisma enum and generate a migration.
 */

export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  INSTRUCTOR: 'INSTRUCTOR',
  STUDENT: 'STUDENT',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const UserStatus = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DEACTIVATED: 'DEACTIVATED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const CourseStatus = {
  DRAFT: 'DRAFT',
  IN_REVIEW: 'IN_REVIEW',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type CourseStatus = (typeof CourseStatus)[keyof typeof CourseStatus];

export const EnrollmentStatus = {
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
} as const;
export type EnrollmentStatus = (typeof EnrollmentStatus)[keyof typeof EnrollmentStatus];

export const OtpPurpose = {
  EMAIL_VERIFICATION: 'EMAIL_VERIFICATION',
  LOGIN: 'LOGIN',
  PASSWORD_RESET: 'PASSWORD_RESET',
  MFA: 'MFA',
} as const;
export type OtpPurpose = (typeof OtpPurpose)[keyof typeof OtpPurpose];

export const LiveSessionStatus = {
  SCHEDULED: 'SCHEDULED',
  LIVE: 'LIVE',
  ENDED: 'ENDED',
  CANCELLED: 'CANCELLED',
} as const;
export type LiveSessionStatus = (typeof LiveSessionStatus)[keyof typeof LiveSessionStatus];

export const NotificationType = {
  ENROLLMENT_CONFIRMED: 'ENROLLMENT_CONFIRMED',
  COURSE_PUBLISHED: 'COURSE_PUBLISHED',
  LIVE_SESSION_SCHEDULED: 'LIVE_SESSION_SCHEDULED',
  PAYMENT_RECEIVED: 'PAYMENT_RECEIVED',
  GENERIC: 'GENERIC',
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

export const OrderStatus = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
  CANCELLED: 'CANCELLED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

/**
 * Fine-grained permissions used by the RBAC layer. Roles map to sets of these.
 */
export const Permission = {
  USER_READ: 'user:read',
  USER_WRITE: 'user:write',
  USER_DELETE: 'user:delete',
  COURSE_READ: 'course:read',
  COURSE_WRITE: 'course:write',
  COURSE_PUBLISH: 'course:publish',
  COURSE_DELETE: 'course:delete',
  ENROLLMENT_READ: 'enrollment:read',
  ENROLLMENT_WRITE: 'enrollment:write',
  LIVE_SESSION_HOST: 'live_session:host',
  PLATFORM_ADMIN: 'platform:admin',
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];
