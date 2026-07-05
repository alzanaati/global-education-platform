'use client';

import type { LiveFileUpload, LiveSharedFile } from '@gep/types';
import { useDataChannel } from '@livekit/components-react';
import { useCallback, useState } from 'react';

import { apiFetch } from '@/lib/api-client';

const FILES_TOPIC = 'files';

/**
 * File sharing for a live session: the host presigns an S3 upload, PUTs the
 * file, then broadcasts its download URL to every participant over the LiveKit
 * data channel (topic `files`). Receivers append it to the shared list.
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
        const contentType = file.type || 'application/octet-stream';
        const presign = await apiFetch<LiveFileUpload>(
          `/live/sessions/${sessionId}/files/upload-url`,
          { method: 'POST', token, body: { filename: file.name, contentType } },
        );

        const put = await fetch(presign.uploadUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': contentType },
        });
        if (!put.ok) throw new Error(`فشل رفع الملف (${put.status})`);

        const shared: LiveSharedFile = {
          name: file.name,
          url: presign.downloadUrl,
          size: file.size,
          at: new Date().toISOString(),
        };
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
