'use client';

import type { LiveSharedFile } from '@gep/types';
import { useDataChannel } from '@livekit/components-react';
import { useCallback, useState } from 'react';

import { env } from '@/lib/env';

const FILES_TOPIC = 'files';

/**
 * File sharing for a live session: the host uploads a file to the API (which
 * stores it via the active storage driver), then the returned download URL is
 * broadcast to every participant over the LiveKit data channel (topic `files`).
 */
export function useLiveFiles(sessionId: string, token: string | null) {
  const [files, setFiles] = useState<LiveSharedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { send } = useDataChannel(FILES_TOPIC, (msg) => {
    try {
      const file = JSON.parse(new TextDecoder().decode(msg.payload)) as LiveSharedFile;
      setFiles((prev) => [...prev, file]);
    } catch {
      /* ignore malformed data-channel payloads */
    }
  });

  const upload = useCallback(
    async (file: File) => {
      if (!token) return;
      setUploading(true);
      setError(null);
      try {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch(`${env.apiUrl}/live/sessions/${sessionId}/files`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        if (!res.ok) throw new Error(`فشل رفع الملف (${res.status})`);

        const { data: shared } = (await res.json()) as { data: LiveSharedFile };
        await send(new TextEncoder().encode(JSON.stringify(shared)), {});
        setFiles((prev) => [...prev, shared]);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'فشل رفع الملف');
      } finally {
        setUploading(false);
      }
    },
    [sessionId, token, send],
  );

  return { files, upload, uploading, error };
}
