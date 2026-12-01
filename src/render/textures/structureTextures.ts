import Phaser from 'phaser';
import { registerPixelTexture } from './pixelPainter.ts';

const HEARTH_LIT_1 = [
  '.......nn.......',
  '......nOon......',
  '.....nOYYOn.....',
  '....nOYYYYOn....',
  '....noYYYYon....',
  '...nKKoOOoKKn...',
  '..nKKbBllBbKKn..',
  '..nKbllllllBKn..',
  '..nKKbbbbbbKKn..',
  '...nnKKKKKKnn...',
  '.....nnnnnn.....',
];

const HEARTH_LIT_2 = [
  '......n..n......',
  '......noOn......',
  '.....nOYYOn.....',
  '....noYYYYon....',
  '....noOYYOon....',
  '...nKKoOOoKKn...',
  '..nKKbBllBbKKn..',
  '..nKbllllllBKn..',
  '..nKKbbbbbbKKn..',
  '...nnKKKKKKnn...',
  '.....nnnnnn.....',
];

const TENT_1 = [
  '.........nnnn.........',
  '.......nnUUUUnn.......',
  '......nUUUUUUUUn......',
  '.....nUUUUuuuuUUn.....',
  '....nUUUUnnnnuUUUn....',
  '...nUUUUnnnnnnuUUUn...',
  '..nUUUUUnnnnnnnuUUUn..',
  '..nUUxUUnnbbnnnuUxUn..',
  '..nxxxxxnbbbbbbnxxxn..',
  '..nnnnnnnnnnnnnnnnnn..',
];

const TENT_2 = [
  '.......nnnnnnnn.......',
  '.....nnRRRRRRRRnn.....',
  '....nRRRRrrrrRRRRn....',
  '...nRRRrrrrrrrrRRRn...',
  '..nRRRRrrrrrrrrRRRRn..',
  '.nBBBBBBBBBBBBBBBBBBn.',
  '.nBllllBYYnnYYBllllBn.',
  '.nBbbbbBnnbbnnBbbbbBn.',
  '.nBbbbbBnbBBbnBbbbbBn.',
  '.nnnnnnnnnnnnnnnnnnnn.',
];

const TENT_3 = [
  '.....nnnnnnnnnnnn.....',
  '...nnRRRRRRRRRRRRnn...',
  '..nRRRrrrrYYrrrrRRRn..',
  '.nRRRRrrrrrrrrrrrrRRn.',
  '.nBBBBBBBBBBBBBBBBBBn.',
  '.nBllYYBnnbbnnBYYllBn.',
  '.nBbbbbBnbBBbnBbbbbBn.',
  '.nKKbbKKnbbbbnKKbbKKn.',
  '.nnnnnnnnnnnnnnnnnnnn.',
];

const TRIBE_CAMP = [
  '......nn....nn......',
  '......ny....y8......',
  '.....n88nnnn88n.....',
  '....nUUUU88UUUUn....',
  '...nUUbUUbbUUbUUn...',
  '..nUUbbnnbbnnbbUUn..',
  '..nUbnnnb88bnnnbbn..',
  '..nnnnnnnnnnnnnnnn..',
];

const PLOT_EMPTY = [
  '.nnnnnnnnnnnnnn.',
  'nQQQQQQQQQQQQQQn',
  'nQqQqQqQqQqQqQqn',
  'nQQQQQQQQQQQQQQn',
  'nQqQqQqQqQqQqQqn',
  'nQQQQQQQQQQQQQQn',
  '.nnnnnnnnnnnnnn.',
];

const PLOT_GROWING = [
  '.nnnnnnnnnnnnnn.',
  'nQQttQQttQQttQQn',
  'nQqtTQQqtTQQqtTn',
  'nQQQQQQQQQQQQQQn',
  'nQttQQQttQQQttQn',
  'nQQQQQQQQQQQQQQn',
  '.nnnnnnnnnnnnnn.',
];

const PLOT_READY = [
  '.nnnnnnnnnnnnnn.',
  'nQyyTQyyTQyyTQQn',
  'nQYYtQYYtQYYtQQn',
  'nQQttQQttQQttQQn',
  'nQyyTQyyTQyyTQQn',
  'nQQQQQQQQQQQQQQn',
  '.nnnnnnnnnnnnnn.',
];

const PEN_ANIMAL = [
  '.nnnnnnnnnnnnnn.',
  'nBllBllBllBllBln',
  'nbcccbccccbcccbn',
  'nBccccccccccccBn',
  'nbcUUccccsUUccbn',
  'nBllBllBllBllBln',
  '.nnnnnnnnnnnnnn.',
];

const BLD_FOUNDATION = [
  '..nnnnnnnnnnnn..',
  '.nKKKKKKKKKKKKn.',
  '.nKbbKKKKKKbbKn.',
  '.nKb..kkkk..bKn.',
  '.nKKKKKKKKKKKKn.',
  '..nnnnnnnnnnnn..',
];

const BLD_FARM_BUILT = [
  '....nnnnnnnnnn....',
  '..nnRRRRRRRRRRnn..',
  '.nRRRrrrrrrrrRRRn.',
  '.nBBBBBBBBBBBBBBn.',
  '.nBllYYBnnBYYllBn.',
  '.nBbbbbBbbBbbbbBn.',
  '.nnnnnnnnnnnnnnnn.',
];

export function registerStructureTextures(scene: Phaser.Scene): void {
  registerPixelTexture(scene, 'hearth_lit_1', HEARTH_LIT_1, 2);
  registerPixelTexture(scene, 'hearth_lit_2', HEARTH_LIT_2, 2);
  registerPixelTexture(scene, 'camp_tent_1', TENT_1, 2);
  registerPixelTexture(scene, 'camp_tent_2', TENT_2, 2);
  registerPixelTexture(scene, 'camp_tent_3', TENT_3, 2);
  registerPixelTexture(scene, 'tribe_camp', TRIBE_CAMP, 2);
  registerPixelTexture(scene, 'plot_empty', PLOT_EMPTY, 2);
  registerPixelTexture(scene, 'plot_growing', PLOT_GROWING, 2);
  registerPixelTexture(scene, 'plot_ready', PLOT_READY, 2);
  registerPixelTexture(scene, 'pen_animal', PEN_ANIMAL, 2);
  registerPixelTexture(scene, 'bld_foundation', BLD_FOUNDATION, 2);
  registerPixelTexture(scene, 'bld_farm_built', BLD_FARM_BUILT, 2);
}
