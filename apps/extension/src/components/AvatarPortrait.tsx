import {
  GRAIN_COLORS,
  getAvatarPresetFromUrl,
  type AvatarPresetId,
} from '@grain/shared';

interface AvatarPortraitProps {
  name: string;
  preset?: AvatarPresetId | null;
  avatarUrl?: string | null;
}

const INK = GRAIN_COLORS.ink;

/**
 * Crisp 2D cel-shaded Pop-Zine illustrated character portrait (4 female + 4 male presets)
 * with thick #1E152A outlines and expressive cartoon traits.
 */
export function AvatarPortrait({ name, preset, avatarUrl }: AvatarPortraitProps) {
  const id = preset ?? getAvatarPresetFromUrl(avatarUrl, name);

  return (
    <svg
      viewBox="0 0 64 64"
      width="100%"
      height="100%"
      style={{ display: 'block' }}
      aria-hidden="true"
    >
      {id === 'maya' && (
        <g>
          {/* Dark wavy hair back */}
          <path
            d="M14 48 C13 24, 18 10, 32 10 C46 10, 51 24, 50 48 Z"
            fill="#231830"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Shoulders */}
          <path
            d="M16 64 C18 52, 24 48, 32 48 C40 48, 46 52, 48 64 Z"
            fill="#EC4899"
            stroke={INK}
            strokeWidth="2.6"
          />
          {/* Earrings */}
          <circle cx="17" cy="36" r="2.8" fill="#F59E0B" stroke={INK} strokeWidth="2" />
          <circle cx="47" cy="36" r="2.8" fill="#F59E0B" stroke={INK} strokeWidth="2" />
          {/* Face */}
          <ellipse cx="32" cy="31" rx="13" ry="14.5" fill="#FCD7C2" stroke={INK} strokeWidth="2.6" />
          {/* Bangs */}
          <path
            d="M19 27 C21 15, 29 14, 32 20 C35 14, 43 15, 45 27 C41 21, 36 20, 32 22 C28 20, 23 21, 19 27 Z"
            fill="#231830"
            stroke={INK}
            strokeWidth="2.2"
          />
          {/* Round glasses */}
          <circle cx="26.5" cy="30.5" r="4.6" fill="#FFFFFF" fillOpacity="0.45" stroke={INK} strokeWidth="2.2" />
          <circle cx="37.5" cy="30.5" r="4.6" fill="#FFFFFF" fillOpacity="0.45" stroke={INK} strokeWidth="2.2" />
          <line x1="31.1" y1="30.5" x2="32.9" y2="30.5" stroke={INK} strokeWidth="2.2" />
          {/* Eyes & cheeks */}
          <circle cx="26.5" cy="30.5" r="1.6" fill={INK} />
          <circle cx="37.5" cy="30.5" r="1.6" fill={INK} />
          <circle cx="22.5" cy="35" r="2" fill="#FB7185" fillOpacity="0.6" />
          <circle cx="41.5" cy="35" r="2" fill="#FB7185" fillOpacity="0.6" />
          {/* Smile */}
          <path d="M28.5 38 Q32 41 35.5 38" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {id === 'leo' && (
        <g>
          {/* Shoulders */}
          <path
            d="M15 64 C17 51, 24 47, 32 47 C40 47, 47 51, 49 64 Z"
            fill="#2563EB"
            stroke={INK}
            strokeWidth="2.6"
          />
          {/* Curly orange hair */}
          <path
            d="M16 30 C13 20, 20 11, 27 12 C30 8, 36 8, 39 12 C46 11, 51 20, 48 30 Z"
            fill="#EA580C"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Ears */}
          <circle cx="18" cy="31" r="3" fill="#F9C9AD" stroke={INK} strokeWidth="2.2" />
          <circle cx="46" cy="31" r="3" fill="#F9C9AD" stroke={INK} strokeWidth="2.2" />
          {/* Face */}
          <ellipse cx="32" cy="31" rx="13" ry="14" fill="#FCD7C2" stroke={INK} strokeWidth="2.6" />
          {/* Beard */}
          <path
            d="M19 32 C19 42, 25 47, 32 47 C39 47, 45 42, 45 32 C42 35, 38 36, 32 36 C26 36, 22 35, 19 32 Z"
            fill="#EA580C"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Hair curls on forehead */}
          <path d="M21 22 Q26 17 31 21 Q37 17 43 22" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          {/* Brows & eyes */}
          <line x1="23.5" y1="25.5" x2="28.5" y2="26.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="40.5" y1="25.5" x2="35.5" y2="26.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="26.5" cy="29.5" r="1.8" fill={INK} />
          <circle cx="37.5" cy="29.5" r="1.8" fill={INK} />
          {/* Beard grin */}
          <path d="M28.5 39.5 Q32 42 35.5 39.5" fill="#FFFDF7" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {id === 'sam' && (
        <g>
          {/* Shoulders */}
          <path
            d="M15 64 C17 51, 24 47, 32 47 C40 47, 47 51, 49 64 Z"
            fill="#00C2FF"
            stroke={INK}
            strokeWidth="2.6"
          />
          {/* Ears */}
          <circle cx="18.5" cy="31" r="3" fill="#F9C9AD" stroke={INK} strokeWidth="2.2" />
          <circle cx="45.5" cy="31" r="3" fill="#F9C9AD" stroke={INK} strokeWidth="2.2" />
          {/* Face */}
          <ellipse cx="32" cy="31" rx="13" ry="14" fill="#FDE0CE" stroke={INK} strokeWidth="2.6" />
          {/* Crisp blue comic hair */}
          <path
            d="M19 26 C18 14, 27 10, 35 11 C43 12, 46 18, 45 26 C40 20, 30 20, 19 26 Z"
            fill="#1D4ED8"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M23.5 26.5 L28.5 26 M35.5 26 L40.5 26.5" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="26.5" cy="30" r="1.8" fill={INK} />
          <circle cx="37.5" cy="30" r="1.8" fill={INK} />
          <path d="M32 30.5 L31 34.5 L33 35" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M28 38.5 Q32 41 36.5 38" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {id === 'kai' && (
        <g>
          {/* Shoulders */}
          <path
            d="M15 64 C17 51, 24 47, 32 47 C40 47, 47 51, 49 64 Z"
            fill="#FF5C00"
            stroke={INK}
            strokeWidth="2.6"
          />
          {/* Curly dark afro crown */}
          <path
            d="M17 28 C14 19, 19 11, 26 11 C30 8, 35 8, 39 11 C46 11, 50 19, 47 28 Z"
            fill="#2B1D1A"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Ears */}
          <circle cx="18.5" cy="32" r="2.8" fill="#B97349" stroke={INK} strokeWidth="2.2" />
          <circle cx="45.5" cy="32" r="2.8" fill="#B97349" stroke={INK} strokeWidth="2.2" />
          {/* Warm brown face */}
          <ellipse cx="32" cy="32" rx="12.5" ry="13.8" fill="#C98055" stroke={INK} strokeWidth="2.6" />
          {/* Hairline puffs */}
          <path d="M20 24 Q24 20 28 23 Q32 19 36 23 Q40 20 44 24" fill="#2B1D1A" stroke={INK} strokeWidth="2" />
          <circle cx="26.5" cy="31" r="1.8" fill={INK} />
          <circle cx="37.5" cy="31" r="1.8" fill={INK} />
          {/* Freckles */}
          <circle cx="23.5" cy="35" r="0.9" fill={INK} />
          <circle cx="25.5" cy="36" r="0.9" fill={INK} />
          <circle cx="40.5" cy="35" r="0.9" fill={INK} />
          <circle cx="38.5" cy="36" r="0.9" fill={INK} />
          <path d="M28 39 Q32 42 36 39" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {id === 'zoe' && (
        <g>
          <path d="M15 64 C17 51, 24 47, 32 47 C40 47, 47 51, 49 64 Z" fill="#10B981" stroke={INK} strokeWidth="2.6" />
          {/* Space buns */}
          <circle cx="18" cy="17" r="6" fill="#4C1D95" stroke={INK} strokeWidth="2.4" />
          <circle cx="46" cy="17" r="6" fill="#4C1D95" stroke={INK} strokeWidth="2.4" />
          <ellipse cx="32" cy="31.5" rx="13" ry="14" fill="#F7D0B5" stroke={INK} strokeWidth="2.6" />
          <path d="M19 28 C21 15, 29 14, 32 18 C35 14, 43 15, 45 28 C40 22, 24 22, 19 28 Z" fill="#4C1D95" stroke={INK} strokeWidth="2.4" />
          <circle cx="26.5" cy="31" r="1.8" fill={INK} />
          <circle cx="37.5" cy="31" r="1.8" fill={INK} />
          <path d="M28 38.5 Q32 41.5 36 38.5" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {id === 'chloe' && (
        <g>
          {/* Long auburn wavy hair back */}
          <path
            d="M14 52 C12 30, 17 11, 32 11 C47 11, 52 30, 50 52 Z"
            fill="#9A3412"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M15 64 C17 51, 24 47, 32 47 C40 47, 47 51, 49 64 Z" fill="#00C2FF" stroke={INK} strokeWidth="2.6" />
          <ellipse cx="32" cy="31.5" rx="13" ry="14" fill="#FDE0CE" stroke={INK} strokeWidth="2.6" />
          {/* Headband */}
          <path
            d="M19 25 C22 14, 42 14, 45 25"
            fill="none"
            stroke="#EC4899"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path d="M19 25 C22 14, 42 14, 45 25" fill="none" stroke={INK} strokeWidth="1.6" />
          <path d="M21 25 C25 19, 32 22, 43 24" fill="#9A3412" stroke={INK} strokeWidth="2.2" />
          <circle cx="26.5" cy="31.5" r="1.8" fill={INK} />
          <circle cx="37.5" cy="31.5" r="1.8" fill={INK} />
          <circle cx="22.5" cy="35.5" r="2" fill="#FB7185" fillOpacity="0.55" />
          <circle cx="41.5" cy="35.5" r="2" fill="#FB7185" fillOpacity="0.55" />
          <path d="M27.5 38.5 Q32 42.5 36.5 38.5" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {id === 'nina' && (
        <g>
          {/* Twin dark braids */}
          <circle cx="15.5" cy="39" r="4.5" fill="#1E152A" stroke={INK} strokeWidth="2.2" />
          <circle cx="15.5" cy="47" r="4" fill="#1E152A" stroke={INK} strokeWidth="2.2" />
          <circle cx="48.5" cy="39" r="4.5" fill="#1E152A" stroke={INK} strokeWidth="2.2" />
          <circle cx="48.5" cy="47" r="4" fill="#1E152A" stroke={INK} strokeWidth="2.2" />
          <path d="M15 64 C17 51, 24 47, 32 47 C40 47, 47 51, 49 64 Z" fill="#F59E0B" stroke={INK} strokeWidth="2.6" />
          <ellipse cx="32" cy="31.5" rx="13" ry="14" fill="#B97349" stroke={INK} strokeWidth="2.6" />
          {/* Cozy beanie */}
          <path
            d="M17 26 C18 14, 25 10, 32 10 C39 10, 46 14, 47 26 Z"
            fill="#10B981"
            stroke={INK}
            strokeWidth="2.6"
          />
          <rect x="17" y="21.5" width="30" height="6" rx="3" fill="#059669" stroke={INK} strokeWidth="2.2" />
          <circle cx="26.5" cy="33" r="1.8" fill={INK} />
          <circle cx="37.5" cy="33" r="1.8" fill={INK} />
          <path d="M27.5 39.5 Q32 43 36.5 39.5" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {id === 'alex' && (
        <g>
          <path d="M15 64 C17 51, 24 47, 32 47 C40 47, 47 51, 49 64 Z" fill="#F59E0B" stroke={INK} strokeWidth="2.6" />
          {/* Cap */}
          <ellipse cx="32" cy="32" rx="13" ry="13.5" fill="#F7C9AA" stroke={INK} strokeWidth="2.6" />
          <path d="M18 24 C19 13, 27 10, 34 10 C42 10, 46 15, 46 24 Z" fill="#1E152A" stroke={INK} strokeWidth="2.4" />
          <path d="M16 24 L49 24 L52 27 L18 26 Z" fill="#FF5C00" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="26.5" cy="32" r="1.8" fill={INK} />
          <circle cx="37.5" cy="32" r="1.8" fill={INK} />
          <path d="M28 39 Q32 42.5 36 38.5" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
