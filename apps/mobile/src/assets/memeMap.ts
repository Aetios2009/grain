import type { ImageSourcePropType } from 'react-native';
import { MEME_MANIFEST, type MediaKey } from '@grain/shared';

function tryRequire(loader: () => ImageSourcePropType): ImageSourcePropType | null {
  try {
    return loader();
  } catch {
    return null;
  }
}

/**
 * Static Metro-resolvable asset map for all 10 bundled Gen-Z WebP memes.
 * Literal `require(...)` calls allow Metro to bundle offline assets while
 * `tryRequire` keeps JS unit-test environments safe before `pnpm sync:memes`.
 */
export const MEME_ASSET_LOADERS: Record<MediaKey, () => ImageSourcePropType | null> = {
  '01_zuck_smile': () => tryRequire(() => require('../../assets/memes/01_zuck_smile.webp')),
  '02_side_eye_chloe': () => tryRequire(() => require('../../assets/memes/02_side_eye_chloe.webp')),
  '03_disappointed_fan': () =>
    tryRequire(() => require('../../assets/memes/03_disappointed_fan.webp')),
  '04_doge_bonk': () => tryRequire(() => require('../../assets/memes/04_doge_bonk.webp')),
  '05_elmo_fire': () => tryRequire(() => require('../../assets/memes/05_elmo_fire.webp')),
  '06_kermit_tea': () => tryRequire(() => require('../../assets/memes/06_kermit_tea.webp')),
  '07_harold_pain': () => tryRequire(() => require('../../assets/memes/07_harold_pain.webp')),
  '08_spiderman_point': () =>
    tryRequire(() => require('../../assets/memes/08_spiderman_point.webp')),
  '09_stonks_guy': () => tryRequire(() => require('../../assets/memes/09_stonks_guy.webp')),
  '10_cat_stare': () => tryRequire(() => require('../../assets/memes/10_cat_stare.webp')),
};

export function getMemeAsset(mediaKey: MediaKey): ImageSourcePropType | null {
  const loader = MEME_ASSET_LOADERS[mediaKey];
  return loader ? loader() : null;
}

export function verifyAllManifestMemesMapped(): boolean {
  return MEME_MANIFEST.every((m) => typeof MEME_ASSET_LOADERS[m.key] === 'function');
}
