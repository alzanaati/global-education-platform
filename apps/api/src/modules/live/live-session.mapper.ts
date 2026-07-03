import { type LiveSessionDto } from '@gep/types';
import { type Prisma } from '@prisma/client';

export type LiveSessionWithHost = Prisma.LiveSessionGetPayload<{ include: { host: true } }>;

export function toLiveSessionDto(session: LiveSessionWithHost): LiveSessionDto {
  return {
    id: session.id,
    courseId: session.courseId,
    title: session.title,
    status: session.status,
    roomName: session.roomName,
    scheduledAt: session.scheduledAt.toISOString(),
    startedAt: session.startedAt ? session.startedAt.toISOString() : null,
    endedAt: session.endedAt ? session.endedAt.toISOString() : null,
    host: {
      id: session.host.id,
      firstName: session.host.firstName,
      lastName: session.host.lastName,
    },
  };
}
