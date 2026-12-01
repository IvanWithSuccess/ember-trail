import Phaser from 'phaser';
import { registerPixelTexture } from './pixelPainter.ts';

const HERO = [
  '.....nnnnnn.....',
  '....nZZZZZZn....',
  '..nnZZZZZZZZnn..',
  '.nZZZZbbbbZZZZn.',
  '..nnssssssssnn..',
  '...nsnsnssnSn...',
  '...nssssssssn...',
  '...nnaaaaaann...',
  '..nBaAAAAAAaaBn.',
  '..nBmmMMMMmmmbn.',
  '..nbmmMMMMmmbbn.',
  '...nmmmmmmmmn...',
  '....nbb..bbn....',
  '....nbb..bbn....',
  '....nnn..nnn....',
];

const FOX = [
  '..nn......nn....',
  '.njJn....nJjn...',
  '.njJJnnnnJJjn...',
  '..njjjJJJJjn....',
  '..njnjjJJjnJnn..',
  '...njjIIIIjjjIn.',
  '...njjjjjjjjIIn.',
  '....njjIIjjjnn..',
  '...njjjJJjjjn...',
  '...njn.nn.njn...',
  '...nnn....nnn...',
];

const WOLF = [
  '.nn........nn...',
  '.nvn......nvn...',
  '.nvVnnnnnnVvn...',
  '..nvVVVVVVvn....',
  '..nvnvVVvnvn....',
  '..nvvViiVvvn....',
  '...nvvvvvvvvn...',
  '..nvvvvVVvvvvnn.',
  '.nvvvVVVVVVvvvn.',
  '.nvn.nvv..nvn...',
  '.nnn..nn..nnn...',
];

const BEAR = [
  '..nnn......nnn..',
  '.nBBbnnnnnnbBBn.',
  '.nBBBBBBBBBBBBn.',
  '..nbbnBBBBnbbn..',
  '..nbBBBssBBBbn..',
  '.nBBBBBBBBBBBBn.',
  '.nBBbbbbbbbbBBn.',
  '..nbbbBBBBbbbn..',
  '..nbnn.nn.nbbn..',
  '..nnn......nnn..',
];

export function registerUnitTextures(scene: Phaser.Scene): void {
  registerPixelTexture(scene, 'unit_hero', HERO, 2);
  registerPixelTexture(scene, 'crt_fox', FOX, 2);
  registerPixelTexture(scene, 'crt_wolf', WOLF, 2);
  registerPixelTexture(scene, 'crt_bear', BEAR, 2);
}
