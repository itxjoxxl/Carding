import { useState } from 'react';
import { generateRoomCode } from '@/lib/realtime';
import { useUIStore } from '@/store/uiStore';
import { useRoom } from '@/hooks/useRoom';
import Button from '@/components/ui/Button';

interface RoomCreateProps {
  gameId: string;
  onCreated: (code: string) => void;
}

export default function RoomCreate({ gameId, onCreated }: RoomCreateProps) {
  const { createRoom } = useRoom();
  const { showToast } = useUIStore();
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  async function handleCreate() {
    setLoading(true);
    try {
      const roomCode = generateRoomCode();
      const room = await createRoom(gameId, 6);
      if (room) {
        setCode(room.code);
        onCreated(room.code);
      } else {
        setCode(roomCode);
        onCreated(roomCode);
        showToast('Supabase not configured — using offline mode', 'info');
      }
    } catch {
      showToast('Failed to create room', 'error');
    }
    setLoading(false);
  }

  return (
    <div className="flex flex-col gap-4">
      {code ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-white/60 text-sm font-ui">Room created! Share this code:</p>
          <div className="bg-black/40 rounded-2xl px-8 py-4 text-4xl font-mono font-bold text-yellow-400 tracking-widest">
            {code}
          </div>
          <p className="text-white/30 text-xs font-ui text-center">Ask friends to enter this code to join your room</p>
          <button
            onClick={() => { navigator.clipboard.writeText(code); showToast('Code copied!', 'success'); }}
            className="text-yellow-400 text-sm font-ui underline"
          >
            Copy code
          </button>
        </div>
      ) : (
        <Button variant="gold" size="lg" loading={loading} onClick={handleCreate} fullWidth>
          🏠 Create Room
        </Button>
      )}
    </div>
  );
}
