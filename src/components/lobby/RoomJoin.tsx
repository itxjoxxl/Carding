import { useState } from 'react';
import { useUIStore } from '@/store/uiStore';
import { useRoom } from '@/hooks/useRoom';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';

interface RoomJoinProps {
  onJoined: (code: string) => void;
}

export default function RoomJoin({ onJoined }: RoomJoinProps) {
  const { joinRoom } = useRoom();
  const { showToast } = useUIStore();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleJoin() {
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length !== 6) { setError('Code must be 6 characters'); return; }
    setError('');
    setLoading(true);
    try {
      const room = await joinRoom(trimmed);
      if (room) {
        onJoined(trimmed);
      } else {
        showToast('Room not found or not joinable', 'error');
      }
    } catch {
      showToast('Room not found', 'error');
    }
    setLoading(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <Input
        label="Room Code"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
        placeholder="ABCDEF"
        error={error}
        className="text-center text-2xl font-mono tracking-widest uppercase"
        maxLength={6}
        onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
      />
      <Button variant="gold" size="lg" loading={loading} onClick={handleJoin} fullWidth disabled={code.length !== 6}>
        🚪 Join Room
      </Button>
    </div>
  );
}
