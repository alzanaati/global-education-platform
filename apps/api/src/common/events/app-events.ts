/**
 * Application domain events. Producers emit these via EventEmitter2; listeners
 * (e.g. notifications) react without the producer depending on the consumer.
 */
export const AppEvent = {
  EnrollmentCreated: 'enrollment.created',
} as const;

export interface EnrollmentCreatedEvent {
  userId: string;
  courseId: string;
  courseTitle: string;
}
