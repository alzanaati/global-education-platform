/**
 * Canonical queue names. Centralized so producers and consumers can never
 * drift apart via typos.
 */
export const QUEUE = {
  EMAIL: 'email',
  MEDIA_PROCESSING: 'media-processing',
  NOTIFICATIONS: 'notifications',
} as const;

export type QueueName = (typeof QUEUE)[keyof typeof QUEUE];

/** Payload contract for the email queue. */
export interface EmailJobData {
  to: string;
  subject: string;
  template: 'otp' | 'welcome' | 'password-reset' | 'generic';
  context: Record<string, unknown>;
}

/** Payload contract for the notifications queue (bulk fan-out). */
export interface NotificationJobData {
  userIds: string[];
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}
