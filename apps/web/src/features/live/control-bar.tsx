'use client';

import { useLocalParticipant, useRoomContext } from '@livekit/components-react';
import { Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

/**
 * Media controls. Publishing buttons are shown to the host and to any guest the
 * host has promoted (`canPublish`); everyone gets the leave button.
 */
export function ControlBar({ isHost }: { isHost: boolean }) {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const canPublish = isHost || (localParticipant.permissions?.canPublish ?? false);

  const [mic, setMic] = useState(isHost);
  const [cam, setCam] = useState(isHost);
  const [screen, setScreen] = useState(false);

  const toggleMic = async () => {
    await localParticipant.setMicrophoneEnabled(!mic);
    setMic(!mic);
  };
  const toggleCam = async () => {
    await localParticipant.setCameraEnabled(!cam);
    setCam(!cam);
  };
  const toggleScreen = async () => {
    await localParticipant.setScreenShareEnabled(!screen);
    setScreen(!screen);
  };

  return (
    <div className="border-border bg-card flex items-center justify-center gap-3 border-t px-4 py-3">
      {canPublish && (
        <>
          <Button
            variant={mic ? 'secondary' : 'destructive'}
            size="icon"
            onClick={() => void toggleMic()}
            aria-label="المايكروفون"
          >
            {mic ? <Mic /> : <MicOff />}
          </Button>
          <Button
            variant={cam ? 'secondary' : 'destructive'}
            size="icon"
            onClick={() => void toggleCam()}
            aria-label="الكاميرا"
          >
            {cam ? <Video /> : <VideoOff />}
          </Button>
          <Button
            variant={screen ? 'default' : 'secondary'}
            size="icon"
            onClick={() => void toggleScreen()}
            aria-label="مشاركة الشاشة"
          >
            <MonitorUp />
          </Button>
        </>
      )}
      <Button
        variant="destructive"
        size="icon"
        onClick={() => void room.disconnect()}
        aria-label="مغادرة الفصل"
      >
        <PhoneOff />
      </Button>
    </div>
  );
}
