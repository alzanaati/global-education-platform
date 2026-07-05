import { LiveClassRoom } from '@/features/live/live-class-room';

export const metadata = { title: 'الفصل المباشر' };

// The room is fully client-driven (LiveKit + WebSocket), so render dynamically.
export const dynamic = 'force-dynamic';

export default async function LiveClassPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <LiveClassRoom sessionId={sessionId} />;
}
