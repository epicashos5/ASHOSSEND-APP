import { readableTextOn, type User } from '@ashossend/shared';
import { useApp } from '../store';

interface Props {
  user: User;
  size?: number;
  showPresence?: boolean;
}

export function Avatar({ user, size = 44, showPresence = true }: Props) {
  const presence = useApp((s) => s.presence[user.id] ?? user.presence);
  const initial = user.displayName.trim().charAt(0).toUpperCase() || '?';
  return (
    <span
      className="relative inline-grid shrink-0 place-items-center rounded-full font-bold"
      style={{ width: size, height: size, background: user.avatarColor, color: readableTextOn(user.avatarColor), fontSize: size * 0.4 }}
    >
      {initial}
      {showPresence && (
        <span
          className={`absolute bottom-0 end-0 rounded-full border-2 border-surface-2 ${
            presence === 'online' ? 'bg-emerald-500' : presence === 'away' ? 'bg-amber-400' : 'bg-zinc-400'
          }`}
          style={{ width: Math.max(9, size * 0.25), height: Math.max(9, size * 0.25) }}
        />
      )}
    </span>
  );
}
