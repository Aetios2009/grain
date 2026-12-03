import { describe, expect, it } from 'vitest';
import {
  CHAT_MICROCOPY,
  GRAIN_BOUNDS,
  MEME_MANIFEST,
  PRESET_BLOCK_SCREENS,
  PRESET_EXCUSES,
} from '../src/constants';
import { GRAIN_COLORS, MEMBER_SWATCHES, getMonogramColorForHex } from '../src/tokens';

describe('canonical design tokens, bounds & copy', () => {
  it('has exact 8 member swatches and contrasting monogram rules', () => {
    expect(MEMBER_SWATCHES).toHaveLength(8);
    expect(getMonogramColorForHex('#2563EB')).toBe('#FFFFFF');
    expect(getMonogramColorForHex('#8B5CF6')).toBe('#FFFFFF');
    expect(getMonogramColorForHex('#00C2FF')).toBe('#1E152A');
    expect(GRAIN_COLORS.canvasCream).toBe('#FAF7EE');
    expect(GRAIN_COLORS.ink).toBe('#1E152A');
    expect(GRAIN_COLORS.tangerine).toBe('#FF5C00');
  });

  it('has exact 10 bundled memes, 5 preset excuses, and 6 preset copy screens', () => {
    expect(MEME_MANIFEST).toHaveLength(10);
    expect(PRESET_EXCUSES).toHaveLength(5);
    expect(PRESET_BLOCK_SCREENS).toHaveLength(6);
    expect(GRAIN_BOUNDS.MAX_CUSTOM_NOTES).toBe(9);
    expect(GRAIN_BOUNDS.MAX_NOTE_CHARS).toBe(120);
  });

  it('formats canonical system microcopy templates', () => {
    expect(CHAT_MICROCOPY.unlockLog('Maya', 12, 'Catch-up')).toBe(
      'Maya unlocked for 12m — "Catch-up"'
    );
    expect(CHAT_MICROCOPY.noteCapFull('Leo')).toBe(
      "Leo's note pool is full (9/9). They'll need to delete a note first."
    );
  });
});
