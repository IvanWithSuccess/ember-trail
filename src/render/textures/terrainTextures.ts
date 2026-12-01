import Phaser from 'phaser';
import { registerPixelTexture, registerShadowTexture } from './pixelPainter.ts';

const TILE_GRASS = [
  'gggggggggggggggg',
  'gggGgggggggggggg',
  'gggggggggGgggggg',
  'gggggggggggggggg',
  'gdgggggggggggggg',
  'ggggggGggggggdgg',
  'gggggggggggggggg',
  'gggggggggGgggggg',
  'ggGggggggggggggg',
  'ggggggggggggGggg',
  'ggggggdggggggggg',
  'gggggggggggggggg',
  'ggggggggGggggggg',
  'gdgggggggggggggg',
  'ggggggGggggggggg',
  'ggggggggggggdggg',
];

const TILE_CLEARING = [
  'cccccccccccccccc',
  'ccCcccccccccccCc',
  'ccccccCccccccccc',
  'cccccccccccccccc',
  'cccqcccccccccccc',
  'ccccccccCccccccc',
  'ccccccccccccccqc',
  'ccCccccccccccccc',
  'ccccccccccCccccc',
  'ccccccqccccccccc',
  'cccccccccccccccc',
  'ccccCcccccccccCc',
  'cccccccccccccccc',
  'ccqccccccccCcccc',
  'cccccccccccccccc',
  'ccccccccqccccccc',
];

const TILE_PATH = [
  'cccccccccccccccc',
  'ccCccqccccccCccc',
  'cccccccccccccccc',
  'cqcccccccccCcccc',
  'ccccCccccccccccc',
  'cccccccqcccccccc',
  'cccccccccccCcccc',
  'ccCccccccccccqcc',
  'cccccccccccccccc',
  'ccccqccccccCcccc',
  'cccccccccccccccc',
  'ccCcccccqccccccc',
  'cccccccccccCcccc',
  'cqcccccccccccccc',
  'cccccCccccccqccc',
  'cccccccccccccccc',
];

const TILE_SAND = [
  '2222222222222222',
  '2212222222322222',
  '2222221222222222',
  '2222222222221222',
  '2322222222222222',
  '2222122222232222',
  '2222222222222222',
  '2212222232222212',
  '2222222222222222',
  '2223222212222222',
  '2222222222222322',
  '2122222222222222',
  '2222232222122222',
  '2222222222222222',
  '2232222212223222',
  '2222222222222222',
];

const TILE_QUARRY = [
  'KKKKKKKKKKKKKKKK',
  'KKKiKKKKKKKKkKKK',
  'KKKKKKKKKKKKKKKK',
  'KkKKKKKKiKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKkKKKKKKiKK',
  'KKKKKKKKKKKKKKKK',
  'KKiKKKKKKkKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKkKKKKKKKKiKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKiKKKKKKK',
  'KKkKKKKKKKKKKKKK',
  'KKKKKKKKKKkKKKKK',
  'KKKKKiKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
];

const TILE_FARM_SOIL = [
  'GGGGGGGGGGGGGGGG',
  'GGgGGGGGGGGGGGGG',
  'GGGGGGGGGgGGGGGG',
  'GGGGGGGGGGGGGGGG',
  'GGgGGGGGGGGGGgGG',
  'GGGGGGGGGGGGGGGG',
  'GGGGGGGgGGGGGGGG',
  'GGGGGGGGGGGGGGGG',
  'GGgGGGGGGGGGGGGG',
  'GGGGGGGGgGGGGGGG',
  'GGGGGGGGGGGGGGGG',
  'GGGGgGGGGGGGGGGG',
  'GGGGGGGGGGgGGGGG',
  'GGGGGGGGGGGGGGGG',
  'GGgGGGGGGGGGGgGG',
  'GGGGGGGGGGGGGGGG',
];

const TILE_WATER = [
  'wwwwwwwwwwwwwwww',
  'wwWWwwwwwwwwwwww',
  'wwwwwwwwwwWWwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwWWwwwwwwwwww',
  'wwwwwwwwwwwwWWww',
  'wwwwwwwwwwwwwwww',
  'wWWwwwwwwwwWWwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwWWwwwwwwwww',
  'wwwwwwwwwwwWWwww',
  'wwwwwwwwwwwwwwww',
  'wwwWWwwwwwwwwwww',
  'wwwwwwwwwWWwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwWWwwwwwwwwww',
];

const TILE_BRIDGE_BROKEN = [
  'wwnnwwwwwwwwnnww',
  'wwbBwwwwwwwwBbnw',
  'wwbbwwWWWWwwbbnw',
  'wwnnwwwwwwwwnnww',
  'wwwwwwwwwwwwwwww',
  'wwWWwwwwwwwwWWww',
  'wwwwwwwwwwwwwwww',
  'wwnnwwbBBbwwnnww',
  'wwbBwwqbbqwwBbnw',
  'wwbbwwwwwwwwbbnw',
  'wwnnwwwwwwwwnnww',
  'wwwwwwWWWWwwwwww',
  'wwnnwwwwwwwwnnww',
  'wwbBwwwwwwwwBbnw',
  'wwbbwwwwwwwwbbnw',
  'wwnnwwwwwwwwnnww',
];

const TILE_BRIDGE_BUILT = [
  'wwnnnnnnnnnnnnww',
  'wwbllllllllllbnw',
  'wwBBBBBBBBBBBBnw',
  'wwnnnnnnnnnnnnww',
  'wwbllllllllllbnw',
  'wwBBBBBBBBBBBBnw',
  'wwnnnnnnnnnnnnww',
  'wwbllllllllllbnw',
  'wwBBBBBBBBBBBBnw',
  'wwnnnnnnnnnnnnww',
  'wwbllllllllllbnw',
  'wwBBBBBBBBBBBBnw',
  'wwnnnnnnnnnnnnww',
  'wwbllllllllllbnw',
  'wwBBBBBBBBBBBBnw',
  'wwnnnnnnnnnnnnww',
];

const TREE_S = [
  '......nnnn......',
  '....nnTTTTnn....',
  '...nTTttttTTn...',
  '..nTtPPPPPPtTn..',
  '..nTPppppppPTn..',
  '...nppppppppn...',
  '....nnbbbbnn....',
  '.....nbBBbn.....',
  '.....nbbbbn.....',
  '......nnnn......',
];

const TREE_M = [
  '......nnnnnn......',
  '....nnTTTTTTnn....',
  '..nnTTttttttTTnn..',
  '.nTTttPPPPPPttTTn.',
  '.nTtPPPPppppPPtTn.',
  '.nTPppppppppppPTn.',
  '..nnppppppppppnn..',
  '....nnbbbbbbnn....',
  '.....nbBBBBbn.....',
  '.....nbbbbbbn.....',
  '.....nbBBBBbn.....',
  '......nnnnnn......',
];

const TREE_L = [
  '......nnnnnnnn......',
  '....nnTTTTTTTTnn....',
  '..nnTTttttttttTTnn..',
  '.nTTttPPPPPPPPttTTn.',
  'nTTtPPPPppppPPPPtTTn',
  'nTtPPPppppppppPPPtTn',
  'nTPppppppppppppppPTn',
  '.nnppppppppppppppnn.',
  '...nnnnbbbbbbnnnn...',
  '......nbBBBBbn......',
  '......nbbBBbbn......',
  '......nbBBBBbn......',
  '.....nbbBBBBbbn.....',
  '......nnnnnnnn......',
];

const ROCK_S = [
  '.....nnnnnn.....',
  '...nnIIIIKKnn...',
  '..nIIIKKKKKKKn..',
  '..nIKKKkkkkKKn..',
  '...nKKKKKKKKn...',
  '....nnnnnnnn....',
];

const ROCK_M = [
  '....nnnnnnnn....',
  '..nnIIIIKKKKnn..',
  '.nIIIIIKKKKKKKn.',
  '.nIIKKKKkkkkKKn.',
  '.nKKKKkkkkkkKKn.',
  '..nKKKKKKKKKKn..',
  '...nnnnnnnnnn...',
];

const ROCK_L = [
  '.....nnnnnnnnnn.....',
  '...nnIIIIIIKKKKnn...',
  '..nIIIIIIIKKKKKKKn..',
  '.nIIIKKKKKkkkkKKKKn.',
  '.nIIKKKKkkkkkkkkKKn.',
  '.nKKKKKkkkkkkkkkKKn.',
  '..nKKKKKKKKKKKKKKn..',
  '...nnnnnnnnnnnnnn...',
];

export const TERRAIN_MATRICES: Record<string, readonly string[]> = {
  grass: TILE_GRASS,
  clearing: TILE_CLEARING,
  path: TILE_PATH,
  sand: TILE_SAND,
  quarry_floor: TILE_QUARRY,
  farm_soil: TILE_FARM_SOIL,
  water: TILE_WATER,
  bridge_broken: TILE_BRIDGE_BROKEN,
  bridge_built: TILE_BRIDGE_BUILT,
};

export function registerTerrainTextures(scene: Phaser.Scene): void {
  registerShadowTexture(scene);
  registerPixelTexture(scene, 'obs_tree_s', TREE_S, 2);
  registerPixelTexture(scene, 'obs_tree_m', TREE_M, 2);
  registerPixelTexture(scene, 'obs_tree_l', TREE_L, 2);
  registerPixelTexture(scene, 'obs_rock_s', ROCK_S, 2);
  registerPixelTexture(scene, 'obs_rock_m', ROCK_M, 2);
  registerPixelTexture(scene, 'obs_rock_l', ROCK_L, 2);
}
