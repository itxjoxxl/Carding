import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useProfileStore } from '@/store/profileStore';
import { cn } from '@/lib/cn';

interface AppShellProps {
  children: React.ReactNode;
  showBack?: boolean;
  title?: string;
  className?: string;
}

const NAV_HEIGHT = 56;

export default function AppShell({ children, showBack, title, className }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useProfileStore();

  const contentPaddingBottom = `calc(${NAV_HEIGHT}px + env(safe-area-inset-bottom, 0px))`;

  return (
    <div className={cn('w-full h-full flex flex-col overflow-hidden', className)}>
      <div className="flex items-center justify-between px-4 py-2.5 safe-top flex-shrink-0 bg-felt-dark/80 border-b border-white/5 backdrop-blur-sm">
        <div className="w-10">
          {showBack && (
            <button onClick={() => navigate(-1)} className="text-white/60 hover:text-white transition-colors text-xl">
              ←
            </button>
          )}
        </div>

        {title ? (
          <h1 className="text-base font-bold text-white font-ui">{title}</h1>
        ) : (
          <Link to="/" className="text-xl font-bold text-yellow-400 font-card tracking-wider">
            CARDED
          </Link>
        )}

        <Link to="/profile" className="flex items-center gap-1">
          <span className="text-xl">{profile?.avatar ?? '👤'}</span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin" style={{ paddingBottom: contentPaddingBottom }}>
        {children}
      </div>

      <div
        className="flex-shrink-0 border-t border-white/5 bg-[#0f3d25]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex items-center" style={{ height: NAV_HEIGHT }}>
          <Link to="/" className={cn('flex-1 flex flex-col items-center justify-center py-2 text-white/60 hover:text-white transition-colors', location.pathname === '/' && 'text-white')}>
            <span className="text-lg">🃏</span>
            <span className="text-[11px] font-ui mt-0.5">Games</span>
          </Link>
          <Link to="/profile" className={cn('flex-1 flex flex-col items-center justify-center py-2 text-white/60 hover:text-white transition-colors', location.pathname === '/profile' && 'text-white')}>
            <span className="text-lg">👤</span>
            <span className="text-[11px] font-ui mt-0.5">Profile</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
