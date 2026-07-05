import { randomUUID } from 'node:crypto';

import {
  type AuthenticatedUser,
  type LiveSharedFile,
  LiveSessionStatus,
  UserRole,
} from '@gep/types';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type Prisma } from '@prisma/client';

import { PrismaService } from '@/infra/prisma/prisma.service';
import { CoursesService } from '@/modules/catalog/courses.service';
import { EnrollmentsService } from '@/modules/enrollment/enrollments.service';
import { StorageService } from '@/modules/media/storage.service';

import { type ScheduleLiveSessionDto } from './dto/live.dto';
import { type LiveSessionWithHost } from './live-session.mapper';
import { LiveKitService } from './livekit.service';

const SESSION_INCLUDE = {
  host: true,
  course: { select: { id: true, instructorId: true } },
} as const;

type SessionWithContext = Prisma.LiveSessionGetPayload<{ include: typeof SESSION_INCLUDE }>;

@Injectable()
export class LiveSessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly courses: CoursesService,
    private readonly enrollments: EnrollmentsService,
    private readonly livekit: LiveKitService,
    private readonly storage: StorageService,
  ) {}

  /** Schedule a session for a course the actor owns/administers. */
  async schedule(
    courseId: string,
    host: AuthenticatedUser,
    dto: ScheduleLiveSessionDto,
  ): Promise<LiveSessionWithHost> {
    await this.courses.getOwnedOrThrow(courseId, host);
    const roomName = `course-${courseId.slice(0, 8)}-${randomUUID()}`;
    return this.prisma.liveSession.create({
      data: {
        courseId,
        hostId: host.id,
        title: dto.title,
        roomName,
        scheduledAt: new Date(dto.scheduledAt),
      },
      include: { host: true },
    });
  }

  /** Sessions for a course, visible to the host/admin or enrolled learners. */
  async listForCourse(courseId: string, viewer: AuthenticatedUser): Promise<LiveSessionWithHost[]> {
    await this.assertCanViewCourse(courseId, viewer);
    return this.prisma.liveSession.findMany({
      where: { courseId },
      include: { host: true },
      orderBy: { scheduledAt: 'asc' },
    });
  }

  async start(sessionId: string, actor: AuthenticatedUser): Promise<LiveSessionWithHost> {
    const session = await this.getWithContextOrThrow(sessionId);
    this.assertHost(session, actor);
    if (session.status !== LiveSessionStatus.SCHEDULED) {
      throw new BadRequestException('Only a scheduled session can be started');
    }
    return this.prisma.liveSession.update({
      where: { id: sessionId },
      data: { status: LiveSessionStatus.LIVE, startedAt: new Date() },
      include: { host: true },
    });
  }

  async end(sessionId: string, actor: AuthenticatedUser): Promise<LiveSessionWithHost> {
    const session = await this.getWithContextOrThrow(sessionId);
    this.assertHost(session, actor);
    if (session.status !== LiveSessionStatus.LIVE) {
      throw new BadRequestException('Only a live session can be ended');
    }
    return this.prisma.liveSession.update({
      where: { id: sessionId },
      data: { status: LiveSessionStatus.ENDED, endedAt: new Date() },
      include: { host: true },
    });
  }

  async cancel(sessionId: string, actor: AuthenticatedUser): Promise<LiveSessionWithHost> {
    const session = await this.getWithContextOrThrow(sessionId);
    this.assertHost(session, actor);
    if (session.status === LiveSessionStatus.ENDED) {
      throw new BadRequestException('An ended session cannot be cancelled');
    }
    return this.prisma.liveSession.update({
      where: { id: sessionId },
      data: { status: LiveSessionStatus.CANCELLED },
      include: { host: true },
    });
  }

  /**
   * Produce a LiveKit join token for an entitled participant. Hosts may join a
   * SCHEDULED or LIVE session; participants may join only while LIVE.
   */
  async join(
    sessionId: string,
    user: AuthenticatedUser,
    displayName: string,
  ): Promise<{ session: LiveSessionWithHost; token: string; url: string; isHost: boolean }> {
    const session = await this.getWithContextOrThrow(sessionId);
    const isHost = this.isHost(session, user);
    await this.assertEntitled(session, user, isHost);

    if (
      session.status === LiveSessionStatus.ENDED ||
      session.status === LiveSessionStatus.CANCELLED
    ) {
      throw new BadRequestException('This session is no longer active');
    }
    if (!isHost && session.status !== LiveSessionStatus.LIVE) {
      throw new BadRequestException('The session has not started yet');
    }

    const token = await this.livekit.createJoinToken({
      roomName: session.roomName,
      identity: user.id,
      name: displayName,
      isHost,
    });

    const full = await this.prisma.liveSession.findUniqueOrThrow({
      where: { id: sessionId },
      include: { host: true },
    });
    return { session: full, token, url: this.livekit.serverUrl ?? '', isHost };
  }

  /** Entitlement check used by the WebSocket gateway before joining a room. */
  async assertCanParticipate(sessionId: string, user: AuthenticatedUser): Promise<void> {
    const session = await this.getWithContextOrThrow(sessionId);
    await this.assertEntitled(session, user, this.isHost(session, user));
  }

  /**
   * Store a file the host shares during a session and return its download URL.
   * Only the host may upload; the URL is broadcast to participants over the
   * room's data channel so they can pull the file.
   */
  async saveSessionFile(
    sessionId: string,
    actor: AuthenticatedUser,
    file: { originalname: string; buffer: Buffer; mimetype: string; size: number },
    baseUrl: string,
  ): Promise<LiveSharedFile> {
    const session = await this.getWithContextOrThrow(sessionId);
    this.assertHost(session, actor);
    const key = this.storage.buildKey(`live/${sessionId}`, file.originalname);
    await this.storage.saveObject(key, file.buffer, file.mimetype || 'application/octet-stream');
    const url = await this.storage.objectUrl(key, baseUrl);
    return { name: file.originalname, url, size: file.size, at: new Date().toISOString() };
  }

  /** Host grants/revokes a participant's LiveKit publish permission (guest hosting). */
  async setGuestPublish(
    sessionId: string,
    actor: AuthenticatedUser,
    identity: string,
    canPublish: boolean,
  ): Promise<void> {
    const session = await this.getWithContextOrThrow(sessionId);
    this.assertHost(session, actor);
    if (session.status !== LiveSessionStatus.LIVE) {
      throw new BadRequestException('Guests can only be managed while the session is live');
    }
    await this.livekit.setParticipantCanPublish(session.roomName, identity, canPublish);
  }

  // --- Internals ------------------------------------------------------------

  private async getWithContextOrThrow(sessionId: string): Promise<SessionWithContext> {
    const session = await this.prisma.liveSession.findUnique({
      where: { id: sessionId },
      include: SESSION_INCLUDE,
    });
    if (!session) throw new NotFoundException('Live session not found');
    return session;
  }

  private async assertEntitled(
    session: SessionWithContext,
    user: AuthenticatedUser,
    isHost: boolean,
  ): Promise<void> {
    if (isHost) return;
    const enrolled = await this.enrollments.isActivelyEnrolled(user.id, session.courseId);
    if (!enrolled) throw new ForbiddenException('You are not entitled to this session');
  }

  private async assertCanViewCourse(courseId: string, user: AuthenticatedUser): Promise<void> {
    if (this.isAdmin(user)) return;
    const [course, enrolled] = await Promise.all([
      this.prisma.course.findUnique({ where: { id: courseId }, select: { instructorId: true } }),
      this.enrollments.isActivelyEnrolled(user.id, courseId),
    ]);
    if (!course) throw new NotFoundException('Course not found');
    if (course.instructorId === user.id || enrolled) return;
    throw new ForbiddenException('You do not have access to this course');
  }

  private assertHost(session: SessionWithContext, user: AuthenticatedUser): void {
    if (!this.isHost(session, user)) {
      throw new ForbiddenException('Only the host can manage this session');
    }
  }

  private isHost(
    session: { hostId: string; course: { instructorId: string } },
    user: AuthenticatedUser,
  ): boolean {
    return (
      this.isAdmin(user) || session.hostId === user.id || session.course.instructorId === user.id
    );
  }

  private isAdmin(user: AuthenticatedUser): boolean {
    return user.roles.includes(UserRole.ADMIN) || user.roles.includes(UserRole.SUPER_ADMIN);
  }
}
