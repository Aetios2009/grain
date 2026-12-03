import { getMonogramColorForHex } from '@grain/shared';

interface MemberAvatarProps {
  name: string;
  orbColor: string;
  avatarUrl?: string | null;
  size?: number;
  showNamePill?: boolean;
  pillLabel?: string;
  onClick?: () => void;
  title?: string;
  testId?: string;
}

export function MemberAvatar({
  name,
  orbColor,
  avatarUrl,
  size = 44,
  showNamePill = false,
  pillLabel,
  onClick,
  title,
  testId,
}: MemberAvatarProps) {
  const monogram = (name.trim()[0] ?? 'G').toUpperCase();
  const monogramColor = getMonogramColorForHex(orbColor);
  const label = (pillLabel ?? name).toUpperCase();
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={title}
      data-testid={testId}
      className="grain-avatar-wrap"
      style={{
        cursor: onClick ? 'pointer' : 'default',
        paddingBottom: showNamePill ? 8 : 0,
      }}
    >
      <div
        className="grain-avatar-box"
        style={{
          width: size,
          height: size,
          backgroundColor: orbColor,
          color: monogramColor,
          fontSize: Math.round(size * 0.48),
        }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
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
