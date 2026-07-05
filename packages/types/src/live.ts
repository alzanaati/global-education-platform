import { type LiveSessionStatus } from './enums.js';

export interface LiveSessionDto {
  id: string;
  courseId: string;
  title: string;
  status: LiveSessionStatus;
  roomName: string;
  scheduledAt: string;
  startedAt: string | null;
  endedAt: string | null;
  host: { id: string; firstName: string; lastName: string };
}

/** Everything a client needs to connect to a live room. */
export interface LiveJoinInfo {
  session: LiveSessionDto;
  /** LiveKit access token (JWT) for the participant. */
  token: string;
  /** LiveKit server URL to connect the SFU client to. */
  url: string;
  role: 'host' | 'participant';
}

/** Realtime chat message broadcast over the WebSocket gateway. */
export interface LiveChatMessage {
  id: string;
  sessionId: string;
  userId: string;
  displayName: string;
  body: string;
  sentAt: string;
}

/** Presence event emitted when a participant joins/leaves. */
export interface LivePresenceEvent {
  sessionId: string;
  userId: string;
  displayName: string;
  event: 'joined' | 'left';
  at: string;
}

/** Presigned URLs for a file shared inside a live session. */
export interface LiveFileUpload {
  key: string;
  uploadUrl: string;
  downloadUrl: string;
  expiresIn: number;
}

/** File metadata broadcast to participants over the LiveKit data channel. */
export interface LiveSharedFile {
  name: string;
  url: string;
  size: number;
  at: string;
}
