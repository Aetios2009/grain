import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  GRAIN_BORDERS,
  GRAIN_COLORS,
  GRAIN_RADII,
  evaluateVoteStatus,
} from '@grain/shared';
import { useGrain } from '../services/grainStore';
import {
  MemberAvatar,
  POP_FONTS,
  PopButton,
  PopCard,
  TiltedSticker,
  popStyles,
} from '../styles/popZine';
import { SoloCreateJoinView } from './TabGroupClock';

export function TabGroupChat() {
  const { state, sendChatMessage, castVote } = useGrain();
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<ScrollView | null>(null);

  const memberById = useMemo(() => {
    const map = new Map(state.members.map((m) => [m.userId, m]));
    return map;
  }, [state.members]);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [state.chatEvents.length]);

  if (!state.group) {
    return <SoloCreateJoinView />;
  }

  const handleSend = async () => {
    if (!draft.trim()) return;
    const text = draft.trim();
    setDraft('');
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await sendChatMessage(text);
  };

  return (
    <KeyboardAvoidingView
      style={popStyles.screenCanvas}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={76}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={popStyles.displayTitle}>GROUP CHAT</Text>
        <TiltedSticker
          label={`${state.members.length} LIVE`}
          backgroundColor={GRAIN_COLORS.acidSky}
          textColor={GRAIN_COLORS.ink}
          angleDeg={6}
        />
      </View>

      {/* Message Stream */}
      <ScrollView
        ref={scrollRef}
        style={styles.stream}
        contentContainerStyle={styles.streamContent}
        showsVerticalScrollIndicator={false}
      >
        {state.chatEvents.length === 0 && (
          <View style={styles.emptyState}>
            <TiltedSticker
              label="QUIET ROOM"
              backgroundColor={GRAIN_COLORS.acidSky}
              textColor={GRAIN_COLORS.ink}
              angleDeg={-4}
            />
            <Text style={styles.emptyTitle}>No unlocks or messages yet.</Text>
            <Text style={styles.emptySub}>
              Unlock logs, votes, and quick check-ins appear here.
            </Text>
          </View>
        )}
        {state.chatEvents.map((evt) => {
          if (evt.event_type === 'system_notice') {
            return (
              <View key={evt.id} style={styles.systemBanner}>
                <Text style={styles.systemText}>
                  {String(evt.payload.text ?? 'System update')}
                </Text>
              </View>
            );
          }

          if (evt.event_type === 'unlock_log') {
            return (
              <View key={evt.id} style={styles.silentPill}>
                <Text style={styles.silentPillText}>
                  {String(evt.payload.text ?? 'Unlocked')}
                </Text>
              </View>
            );
          }

          if (evt.event_type === 'vote_card') {
            const reqId = String(evt.payload.requestId ?? '');
            const req = state.voteRequests.find((v) => v.id === reqId);
            const responses = state.voteResponses.filter((r) => r.request_id === reqId);
            const evalRes = req
              ? evaluateVoteStatus(req, responses, state.members.length)
              : null;

            const status = evalRes?.status ?? 'pending';
            const isAccepted = status === 'approved' || status === 'auto_completed';
            const isRejected = status === 'rejected';
            const isLocked = isAccepted || isRejected;
            const myVote = responses.find((r) => r.voter_id === state.user.id)?.decision;
            const tag = String(evt.payload.categoryTag ?? 'VOTE');
            const prompt = String(evt.payload.prompt ?? req?.payload.prompt ?? 'Group Vote');

            const cardBg = isAccepted
              ? GRAIN_COLORS.acidSky
              : isRejected
                ? GRAIN_COLORS.crimsonSoft
                : GRAIN_COLORS.surfaceIvory;

            return (
              <PopCard key={evt.id} backgroundColor={cardBg} style={styles.voteCardWrap}>
                <View style={styles.voteTopRow}>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryText}>{tag}</Text>
                  </View>
                  {isLocked && (
                    <TiltedSticker
                      label={isAccepted ? 'ACCEPTED' : 'REJECTED'}
                      backgroundColor={
                        isAccepted ? GRAIN_COLORS.mint : GRAIN_COLORS.crimson
                      }
                      textColor={GRAIN_COLORS.white}
                      angleDeg={-5}
                    />
                  )}
                </View>

                <Text style={styles.votePrompt}>{prompt}</Text>

                {/* Mini square colored voter chips */}
                <View style={styles.voterRow}>
                  <View style={styles.chipsWrap}>
                    {responses.map((resp) => {
                      const voter = memberById.get(resp.voter_id);
                      return (
                        <View
                          key={`${resp.request_id}-${resp.voter_id}`}
                          style={[
                            styles.voterChip,
                            { backgroundColor: voter?.orbColor ?? GRAIN_COLORS.surfaceMuted },
                          ]}
                        >
                          <Text style={styles.voterChipMark}>
                            {resp.decision === 'approve' ? '✓' : '✕'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                  <Text style={styles.voteCountText}>
                    {responses.length} / {state.members.length} VOTED
                  </Text>
                </View>

                {!isLocked && (
                  <View style={styles.voteActions}>
                    <PopButton
                      label={myVote === 'approve' ? 'YES ✓' : 'YES'}
                      backgroundColor={GRAIN_COLORS.acidSky}
                      textColor={GRAIN_COLORS.ink}
                      shadowOffset={2}
                      style={{ flex: 1 }}
                      onPress={() => void castVote(reqId, 'approve')}
                    />
                    <PopButton
                      label={myVote === 'reject' ? 'NO ✕' : 'NO'}
                      backgroundColor={GRAIN_COLORS.canvasCream}
                      textColor={GRAIN_COLORS.ink}
                      shadowOffset={2}
                      style={{ flex: 1 }}
                      onPress={() => void castVote(reqId, 'reject')}
                    />
                  </View>
                )}
              </PopCard>
            );
          }

          // Standard text + emoji message bubble
          const sender = evt.user_id ? memberById.get(evt.user_id) : undefined;
          const isMe = evt.user_id === state.user.id;
          return (
            <View
              key={evt.id}
              style={[styles.msgRow, isMe ? styles.msgRowMe : styles.msgRowOther]}
            >
              {!isMe && (
                <MemberAvatar
                  displayName={sender?.displayName ?? 'M'}
                  orbColor={sender?.orbColor ?? GRAIN_COLORS.acidSky}
                  avatarUrl={sender?.avatarUrl}
                  size={26}
                />
              )}
              <View style={[styles.bubble, isMe && styles.bubbleMe]}>
                {!isMe && (
                  <Text style={styles.senderName}>
                    {sender?.displayName ?? 'Member'}
                  </Text>
                )}
                <Text style={styles.msgText}>{String(evt.payload.text ?? '')}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Sticky Bottom Composer */}
      <View style={styles.composerBar}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Message group..."
          placeholderTextColor={GRAIN_COLORS.mutedText}
          maxLength={500}
          style={styles.composerInput}
          onSubmitEditing={() => void handleSend()}
        />
        <PopButton
          label="SEND"
          backgroundColor={GRAIN_COLORS.tangerine}
          textColor={GRAIN_COLORS.white}
          shadowOffset={2}
          contentStyle={{ paddingVertical: 10, paddingHorizontal: 14 }}
          onPress={() => void handleSend()}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  stream: {
    flex: 1,
  },
  streamContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  emptyState: {
    marginTop: 14,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.primary,
    borderStyle: 'dashed',
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.card,
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: POP_FONTS.body,
    fontSize: 14,
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
    marginTop: 4,
  },
  emptySub: {
    fontFamily: POP_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
    color: GRAIN_COLORS.mutedText,
    textAlign: 'center',
  },
  systemBanner: {
    alignSelf: 'center',
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.marigold,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  systemText: {
    fontFamily: POP_FONTS.body,
    fontSize: 12,
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
    textAlign: 'center',
  },
  silentPill: {
    alignSelf: 'center',
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.micro,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  silentPillText: {
    fontFamily: POP_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
    color: GRAIN_COLORS.mutedText,
    textAlign: 'center',
  },
  voteCardWrap: {
    width: '100%',
  },
  voteTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  categoryBadge: {
    backgroundColor: GRAIN_COLORS.marigold,
    borderWidth: GRAIN_BORDERS.micro,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  categoryText: {
    fontFamily: POP_FONTS.display,
    fontSize: 11,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  votePrompt: {
    fontFamily: POP_FONTS.body,
    fontSize: 15,
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
    lineHeight: 21,
  },
  voterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 12,
  },
  chipsWrap: {
    flexDirection: 'row',
    gap: 6,
  },
  voterChip: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: GRAIN_BORDERS.micro,
    borderColor: GRAIN_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voterChipMark: {
    fontSize: 11,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  voteCountText: {
    fontFamily: POP_FONTS.display,
    fontSize: 12,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  voteActions: {
    flexDirection: 'row',
    gap: 10,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  msgRowMe: {
    justifyContent: 'flex-end',
  },
  msgRowOther: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '78%',
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bubbleMe: {
    backgroundColor: '#FFF3E8',
  },
  senderName: {
    fontFamily: POP_FONTS.display,
    fontSize: 11,
    fontWeight: '900',
    color: GRAIN_COLORS.mutedText,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  msgText: {
    fontFamily: POP_FONTS.body,
    fontSize: 14,
    fontWeight: '600',
    color: GRAIN_COLORS.ink,
    lineHeight: 19,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderTopWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
  },
  composerInput: {
    flex: 1,
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: POP_FONTS.body,
    fontSize: 14,
    fontWeight: '600',
    color: GRAIN_COLORS.ink,
  },
});
