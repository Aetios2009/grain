import {
  GRAIN_COLORS,
  aggregateMemberStats,
  formatExactDuration,
  type StatsTimeframe,
} from '@grain/shared';
import { useMemo, useState } from 'react';
import { type GrainAppState } from '../lib/grainStore';
import { MemberAvatar } from './MemberAvatar';

interface TabStatisticsProps {
  state: GrainAppState;
}

const TIMEFRAMES: { id: StatsTimeframe; label: string }[] = [
  { id: 'today', label: 'TODAY' },
  { id: 'week', label: 'WEEK' },
  { id: 'month', label: 'MONTH' },
  { id: 'all', label: 'ALL' },
];

export function TabStatistics({ state }: TabStatisticsProps) {
  const [timeframe, setTimeframe] = useState<StatsTimeframe>('week');

  const isSolo = !state.group;
  const membersForStats = useMemo(() => {
    if (state.members.length > 0 && state.group) {
      return state.members.map((m) => ({
        userId: m.userId,
        displayName: m.displayName,
        avatarUrl: m.avatarUrl,
        orbColor: m.orbColor,
      }));
    }
    return [
      {
        userId: state.currentUser.id,
        displayName: state.currentUser.display_name,
        avatarUrl: state.currentUser.avatar_url,
        orbColor: state.currentUser.orb_color,
      },
    ];
  }, [state.members, state.group, state.currentUser]);

  const ranked = useMemo(
    () =>
      aggregateMemberStats(
        membersForStats,
        state.sessionOrbs,
        timeframe,
        state.group?.timezone ?? state.currentUser.timezone
      ),
    [membersForStats, state.sessionOrbs, timeframe, state.group?.timezone, state.currentUser.timezone]
  );

  const maxSeconds = Math.max(60, ...ranked.map((r) => r.totalSeconds));
  const activeLabel = TIMEFRAMES.find((t) => t.id === timeframe)?.label ?? 'WEEK';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Mockup Header */}
      <header className="grain-header-row" style={{ justifyContent: 'center' }}>
        <div className="grain-title-wrap">
          <h1 className="grain-title">{isSolo ? 'STATS' : 'STATISTICS'}</h1>
          <span
            className="grain-tilted-sticker"
            style={{ backgroundColor: GRAIN_COLORS.acidSky, color: GRAIN_COLORS.ink }}
          >
            {activeLabel}
          </span>
        </div>
      </header>

      {/* 4 Timeframe Segmented Pills */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
        {TIMEFRAMES.map((tf) => {
          const active = tf.id === timeframe;
          return (
            <button
              key={tf.id}
              type="button"
              onClick={() => setTimeframe(tf.id)}
              style={{
                padding: '8px 0',
                borderRadius: 9999,
                border: `2.5px solid ${GRAIN_COLORS.ink}`,
                backgroundColor: active
                  ? GRAIN_COLORS.tangerine
                  : GRAIN_COLORS.surfaceIvory,
                boxShadow: active
                  ? `3px 3px 0px ${GRAIN_COLORS.ink}`
                  : `2px 2px 0px ${GRAIN_COLORS.ink}`,
                fontFamily: 'var(--font-body)',
                fontSize: 11,
                fontWeight: 900,
                color: active ? GRAIN_COLORS.canvasCream : GRAIN_COLORS.ink,
                cursor: 'pointer',
              }}
            >
              {tf.label}
            </button>
          );
        })}
      </div>

      {/* Constant Streak Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isSolo ? '1fr' : '1fr 1fr',
          gap: 10,
        }}
      >
        <div
          className="grain-card"
          style={{
            backgroundColor: GRAIN_COLORS.marigold,
            padding: '10px 12px',
            overflow: 'hidden',
          }}
        >
          <div className="grain-zine-overlay" aria-hidden="true" />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.03em' }}>
              PERSONAL STREAK
            </div>
            <div
              className="tabular-nums"
              style={{ fontFamily: 'var(--font-display)', fontSize: 24, lineHeight: 1.1, marginTop: 3 }}
            >
              {state.currentUser.personal_streak} DAYS 🔥
            </div>
          </div>
        </div>

        {!isSolo && state.group && (
          <div
            className="grain-card"
            style={{
              backgroundColor: GRAIN_COLORS.acidSky,
              padding: '10px 12px',
              overflow: 'hidden',
            }}
          >
            <div className="grain-zine-overlay" aria-hidden="true" />
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.03em' }}>
                GROUP STREAK
              </div>
              <div
                className="tabular-nums"
                style={{ fontFamily: 'var(--font-display)', fontSize: 24, lineHeight: 1.1, marginTop: 3 }}
              >
                {state.group.group_streak} WKS ⚡
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ranked Member Comparison Cards (least-to-most used) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {ranked.map((row) => {
          const pct =
            row.totalSeconds === 0 ? 4 : Math.max(8, Math.round((row.totalSeconds / maxSeconds) * 100));
          return (
            <div
              key={row.userId}
              className="grain-card-compact"
              style={{ display: 'flex', flexDirection: 'column', gap: 7 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    className="tabular-nums"
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 17,
                      minWidth: 22,
                    }}
                  >
                    #{row.rank}
                  </span>
                  <MemberAvatar
                    name={row.displayName}
                    orbColor={row.orbColor}
                    avatarUrl={row.avatarUrl}
                    size={42}
                  />
                  <span style={{ fontSize: 15, fontWeight: 900 }}>{row.displayName}</span>
                  {row.isLeastUsed && !isSolo && (
                    <span
                      style={{
                        backgroundColor: GRAIN_COLORS.mint,
                        border: `1.5px solid ${GRAIN_COLORS.ink}`,
                        borderRadius: 6,
                        padding: '2px 6px',
                        fontFamily: 'var(--font-display)',
                        fontSize: 10,
                        letterSpacing: '0.02em',
                      }}
                    >
                      LEAST USED
                    </span>
                  )}
                </div>

                <span
                  className="tabular-nums"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  {row.totalSeconds === 0 ? '0m' : formatExactDuration(row.totalSeconds)}
                </span>
              </div>

              {/* 2px outlined proportional fill bar in member's Sand/Orb color */}
              <div
                style={{
                  height: 12,
                  backgroundColor: GRAIN_COLORS.surfaceMuted,
                  border: `1.5px solid ${GRAIN_COLORS.ink}`,
                  borderRadius: 9999,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    backgroundColor: row.orbColor,
                    borderRight: pct < 100 ? `1.5px solid ${GRAIN_COLORS.ink}` : 'none',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
