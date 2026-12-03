import {
  CHAT_MICROCOPY,
  GRAIN_COLORS,
  evaluateVoteStatus,
  getMonogramColorForHex,
} from '@grain/shared';
import { Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { grainStore, type GrainAppState } from '../lib/grainStore';
import { GroupSoloView } from './GroupSoloView';
import { MemberAvatar } from './MemberAvatar';

interface TabGroupChatProps {
  state: GrainAppState;
}

const VOTE_CATEGORY_COLOR: Record<string, string> = {
  'FOCUS REQUEST': GRAIN_COLORS.acidSky,
  'APP SWAP': GRAIN_COLORS.marigold,
  'LIMIT CHANGE': GRAIN_COLORS.tangerine,
  'GROUP RULE': GRAIN_COLORS.marigold,
  'LEAVE REQUEST': GRAIN_COLORS.crimsonSoft,
};

export function TabGroupChat({ state }: TabGroupChatProps) {
  const [draft, setDraft] = useState('');
  const streamRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = streamRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [state.chatEvents.length]);

  if (!state.group) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <header className="grain-header-row">
          <h1 className="grain-title">GROUP CHAT</h1>
          <span
            className="grain-tilted-sticker"
            style={{ backgroundColor: GRAIN_COLORS.surfaceMuted }}
          >
            SOLO
          </span>
        </header>
        <GroupSoloView />
      </div>
    );
  }

  const memberMap = new Map(state.members.map((m) => [m.userId, m]));
  const voteMap = new Map(state.voteRequests.map((v) => [v.id, v]));

  async function handleSend() {
    if (!draft.trim()) return;
    const text = draft;
    setDraft('');
    await grainStore.sendChatMessage(text);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
      {/* Mockup Header */}
      <header className="grain-header-row" style={{ justifyContent: 'center' }}>
        <div className="grain-title-wrap">
          <h1 className="grain-title">GROUP CHAT</h1>
          <span
            className="grain-tilted-sticker"
            style={{
              backgroundColor: GRAIN_COLORS.tangerine,
              color: GRAIN_COLORS.canvasCream,
            }}
          >
            {state.members.length} LIVE
          </span>
        </div>
      </header>

      {/* Stream */}
      <div
        ref={streamRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          paddingRight: 2,
        }}
      >
        {state.chatEvents.length === 0 && (
          <div className="grain-empty-state" style={{ marginTop: 12 }}>
            <span
              className="grain-tilted-sticker"
              style={{ backgroundColor: GRAIN_COLORS.acidSky, transform: 'rotate(-4deg)' }}
            >
              QUIET ROOM
            </span>
            <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4 }}>
              No unlocks or messages yet.
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: GRAIN_COLORS.mutedText }}>
              Unlock logs, votes, and quick check-ins appear here.
            </div>
          </div>
        )}
        {state.chatEvents.map((ev) => {
          if (ev.event_type === 'system_notice') {
            const text = String(ev.payload.text ?? '');
            return (
              <div
                key={ev.id}
                style={{
                  alignSelf: 'center',
                  background: GRAIN_COLORS.marigold,
                  border: `2px solid ${GRAIN_COLORS.ink}`,
                  borderRadius: 11,
                  padding: '6px 12px',
                  fontSize: 11,
                  fontWeight: 800,
                  textAlign: 'center',
                  maxWidth: '92%',
                }}
              >
                {text}
              </div>
            );
          }

          if (ev.event_type === 'unlock_log') {
            const senderName = String(
              ev.payload.displayName ??
                memberMap.get(ev.user_id ?? '')?.displayName ??
                'Member'
            );
            const mins = Number(ev.payload.minutes ?? 1);
            const excuse = String(ev.payload.excuse ?? 'Unlock');
            return (
              <div
                key={ev.id}
                style={{
                  alignSelf: 'center',
                  background: GRAIN_COLORS.surfaceIvory,
                  border: `1.5px solid ${GRAIN_COLORS.ink}`,
                  borderRadius: 9999,
                  padding: '5px 12px',
                  fontSize: 11,
                  fontWeight: 800,
                  textAlign: 'center',
                  color: GRAIN_COLORS.ink,
                }}
              >
                {CHAT_MICROCOPY.unlockLog(senderName.toUpperCase(), mins, excuse)}
              </div>
            );
          }

          if (ev.event_type === 'vote_card') {
            const reqId = String(ev.payload.requestId ?? '');
            const req = voteMap.get(reqId);
            if (!req) return null;
            const categoryTag = String(ev.payload.categoryTag ?? 'GROUP VOTE');
            const prompt = String(ev.payload.prompt ?? '');
            const reqResponses = state.voteResponses.filter((r) => r.request_id === req.id);
            const evalRes = evaluateVoteStatus(req, reqResponses, state.members.length);
            const isApproved =
              evalRes.status === 'approved' || evalRes.status === 'auto_completed';
            const isRejected = evalRes.status === 'rejected';
            const isDecided = isApproved || isRejected;
            const myVote = reqResponses.find((r) => r.voter_id === state.currentUser.id);
            const nonReqOtherMember = state.members.find(
              (m) => m.userId !== req.requester_id && m.userId !== state.currentUser.id
            );

            const cardBg = isApproved
              ? GRAIN_COLORS.acidSky
              : isRejected
                ? GRAIN_COLORS.crimsonSoft
                : GRAIN_COLORS.surfaceIvory;

            return (
              <div
                key={ev.id}
                className="grain-card"
                style={{
                  backgroundColor: cardBg,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span
                    style={{
                      backgroundColor:
                        VOTE_CATEGORY_COLOR[categoryTag] ?? GRAIN_COLORS.marigold,
                      border: `1.5px solid ${GRAIN_COLORS.ink}`,
                      borderRadius: 6,
                      padding: '2px 7px',
                      fontFamily: 'var(--font-display)',
                      fontSize: 11,
                      letterSpacing: '0.02em',
                    }}
                  >
                    {categoryTag}
                  </span>

                  {isDecided && (
                    <span
                      className="grain-tilted-sticker"
                      style={{
                        transform: 'rotate(-5deg)',
                        backgroundColor: isApproved
                          ? GRAIN_COLORS.surfaceIvory
                          : GRAIN_COLORS.crimson,
                        color: isApproved ? GRAIN_COLORS.ink : GRAIN_COLORS.white,
                      }}
                    >
                      {isApproved ? 'ACCEPTED' : 'REJECTED'}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.3 }}>
                  {prompt}
                </div>

                {/* Mini square colored voter chips */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    {reqResponses.map((resp) => {
                      const voter = memberMap.get(resp.voter_id);
                      const bg = voter?.orbColor ?? GRAIN_COLORS.acidSky;
                      return (
                        <span
                          key={resp.voter_id}
                          title={`${voter?.displayName ?? 'Member'}: ${resp.decision}`}
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: 4,
                            border: `1.5px solid ${GRAIN_COLORS.ink}`,
                            backgroundColor: bg,
                            color: getMonogramColorForHex(bg),
                            fontSize: 10,
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {resp.decision === 'approve' ? '✓' : '✕'}
                        </span>
                      );
                    })}
                  </div>
                  <span
                    className="tabular-nums"
                    style={{ fontSize: 11, fontWeight: 800, color: GRAIN_COLORS.ink }}
                  >
                    {reqResponses.length} / {state.members.length} VOTED
                  </span>
                </div>

                {!isDecided && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="grain-btn grain-btn-sky grain-btn-sm"
                      style={{
                        flex: 1,
                        opacity: 1,
                        transform: myVote?.decision === 'approve' ? 'translate(2px, 2px)' : undefined,
                        boxShadow: myVote?.decision === 'approve' ? 'none' : undefined,
                      }}
                      disabled={Boolean(myVote && myVote.decision === 'approve')}
                      onClick={() => void grainStore.castVote(req.id, 'approve')}
                    >
                      {myVote?.decision === 'approve' ? 'YES ✓' : 'YES'}
                    </button>
                    <button
                      type="button"
                      className="grain-btn grain-btn-ivory grain-btn-sm"
                      style={{
                        flex: 1,
                        opacity: 1,
                        transform: myVote?.decision === 'reject' ? 'translate(2px, 2px)' : undefined,
                        boxShadow: myVote?.decision === 'reject' ? 'none' : undefined,
                      }}
                      disabled={Boolean(myVote && myVote.decision === 'reject')}
                      onClick={() => void grainStore.castVote(req.id, 'reject')}
                    >
                      {myVote?.decision === 'reject' ? 'NO ✕' : 'NO'}
                    </button>
                  </div>
                )}

                {!isDecided &&
                  state.mode === 'demo' &&
                  req.requester_id === state.currentUser.id &&
                  nonReqOtherMember && (
                    <button
                      type="button"
                      onClick={() =>
                        void grainStore.castVote(req.id, 'approve', nonReqOtherMember.userId)
                      }
                      style={{
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        fontSize: 10,
                        fontWeight: 800,
                        color: GRAIN_COLORS.mutedText,
                        textDecoration: 'underline',
                        cursor: 'pointer',
                        alignSelf: 'flex-start',
                      }}
                    >
                      Demo: Simulate {nonReqOtherMember.displayName} voting YES
                    </button>
                  )}
              </div>
            );
          }

          // Normal text + emoji bubble
          const sender = memberMap.get(ev.user_id ?? '');
          const isMe = ev.user_id === state.currentUser.id;
          const text = String(ev.payload.text ?? '');
          return (
            <div
              key={ev.id}
              style={{
                display: 'flex',
                flexDirection: isMe ? 'row-reverse' : 'row',
                alignItems: 'flex-end',
                gap: 7,
              }}
            >
              <MemberAvatar
                name={sender?.displayName ?? 'Alex'}
                orbColor={sender?.orbColor ?? state.currentUser.orb_color}
                avatarUrl={sender?.avatarUrl}
                size={36}
              />
              <div
                className="grain-card-compact"
                style={{
                  maxWidth: '75%',
                  padding: '9px 12px',
                  fontSize: 13,
                  fontWeight: 700,
                  backgroundColor: isMe ? GRAIN_COLORS.acidSky : GRAIN_COLORS.surfaceIvory,
                }}
              >
                {!isMe && (
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      color: GRAIN_COLORS.mutedText,
                      marginBottom: 2,
                    }}
                  >
                    {sender?.displayName ?? 'Member'}
                  </div>
                )}
                <div>{text}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        style={{
          display: 'flex',
          gap: 8,
          paddingTop: 4,
          flexShrink: 0,
        }}
      >
        <input
          type="text"
          className="grain-input"
          placeholder="Message the group..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          type="submit"
          className="grain-btn grain-btn-tangerine grain-btn-sm"
          disabled={!draft.trim()}
          aria-label="Send message"
          style={{ padding: '0 13px' }}
        >
          <Send size={16} strokeWidth={2.5} />
        </button>
      </form>
    </div>
  );
}
