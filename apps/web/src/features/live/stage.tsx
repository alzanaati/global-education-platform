'use client';

import { useTracks, VideoTrack } from '@livekit/components-react';
import { Track } from 'livekit-client';
import { MonitorUp, UserRound } from 'lucide-react';

/**
 * Split-screen stage. The main area shows the active screen share, or the
 * instructor's camera when nobody is sharing. Any additional publishers
 * (promoted guests) appear as a scrollable side strip.
 */
export function Stage({ hostIdentity, title }: { hostIdentity: string; title: string }) {
  const cameraTracks = useTracks([Track.Source.Camera]);
  const screenTracks = useTracks([Track.Source.ScreenShare]);

  const screen = screenTracks[0];
  const hostCam = cameraTracks.find((t) => t.participant.identity === hostIdentity);
  const guestCams = cameraTracks.filter((t) => t.participant.identity !== hostIdentity);
  const main = screen ?? hostCam;

  return (
    <div className="relative flex min-h-0 flex-1 gap-3 p-3">
      <div className="border-border relative min-w-0 flex-1 overflow-hidden rounded-xl border bg-black">
        {main ? (
          <VideoTrack trackRef={main} className="h-full w-full object-contain" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-white/50">
            <UserRound className="size-12" />
            <span className="text-sm">بانتظار بدء بثّ المعلم…</span>
          </div>
        )}
        <span className="absolute right-3 top-3 flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
          {screen ? (
            <>
              <MonitorUp className="size-3.5" /> مشاركة الشاشة
            </>
          ) : (
            `المعلم · ${title}`
          )}
        </span>
      </div>

      {guestCams.length > 0 && (
        <div className="flex w-44 shrink-0 flex-col gap-3 overflow-y-auto">
          {guestCams.map((t) => (
            <div
              key={t.participant.sid}
              className="border-border relative aspect-video overflow-hidden rounded-lg border bg-black"
            >
              <VideoTrack trackRef={t} className="h-full w-full object-cover" />
              <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-white">
                {t.participant.name || 'ضيف'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
