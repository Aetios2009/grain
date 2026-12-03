import { getMonogramColorForHex } from '@grain/shared';
import { AvatarPortrait } from './AvatarPortrait';

interface MemberAvatarProps {
  name: string;
  orbColor: string;
  avatarUrl?: string | null;
  size?: number;
  showNamePill?: boolean;
  pillLabel?: string;
  useMonogramOnly?: boolean;
  onClick?: () => void;
  title?: string;
  testId?: string;
}

export function MemberAvatar({
  name,
  orbColor,
  avatarUrl,
  size = 64,
  showNamePill = false,
  pillLabel,
  useMonogramOnly = false,
  onClick,
  title,
  testId,
}: MemberAvatarProps) {
  const monogram = (name.trim()[0] ?? 'G').toUpperCase();
  const monogramColor = getMonogramColorForHex(orbColor);
  const label = (pillLabel ?? name).toUpperCase();
  const Tag = onClick ? 'button' : 'div';
  const showPortrait = !avatarUrl && !useMonogramOnly && size >= 28;

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={title}
      data-testid={testId}
      className="grain-avatar-wrap"
      style={{
        cursor: onClick ? 'pointer' : 'default',
        paddingBottom: showNamePill ? 11 : 0,
      }}
    >
      <div
        className="grain-avatar-box"
        style={{
          width: size,
          height: size,
          backgroundColor: orbColor,
          color: monogramColor,
          fontSize: Math.round(size * 0.46),
        }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : showPortrait ? (
          <AvatarPortrait name={name} />
        ) : (
          <span>{monogram}</span>
        )}
      </div>
      {showNamePill && (
        <span
          className="grain-avatar-name-pill"
          style={{
            backgroundColor: orbColor,
            color: monogramColor,
          }}
        >
          {label}
        </span>
      )}
    </Tag>
  );
}
