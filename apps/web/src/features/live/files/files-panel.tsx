'use client';

import { FileDown, Loader2, Upload } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useLiveFiles } from './use-live-files';

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FilesPanel({
  sessionId,
  token,
  isHost,
}: {
  sessionId: string;
  token: string | null;
  isHost: boolean;
}) {
  const { files, upload, uploading, error } = useLiveFiles(sessionId, token);

  return (
    <div className="flex h-full flex-col p-3">
      {isHost && (
        <label className="mb-3 block">
          <input
            type="file"
            hidden
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
              e.target.value = '';
            }}
          />
          <Button asChild variant="secondary" className="w-full cursor-pointer">
            <span>
              {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
              {uploading ? 'جارٍ الرفع…' : 'رفع ملف للطلاب'}
            </span>
          </Button>
        </label>
      )}

      {error && <p className="text-destructive mb-2 text-xs">{error}</p>}

      <ul className="space-y-2 overflow-y-auto">
        {files.length === 0 && (
          <li className="text-muted-foreground pt-6 text-center text-sm">لا توجد ملفات مشتركة.</li>
        )}
        {files.map((f, i) => (
          <li key={`${f.url}-${i}`}>
            <a
              href={f.url}
              target="_blank"
              rel="noreferrer"
              className="border-border hover:bg-accent flex items-center gap-2 rounded-md border p-2 text-sm transition-colors"
            >
              <FileDown className="text-primary size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="text-muted-foreground shrink-0 text-xs">{formatSize(f.size)}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
