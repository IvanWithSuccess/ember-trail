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

const SCIENTIST = [
  '.....nnnnnn.....',
  '....nIIIIIIIn...',
  '...nIUUUUUUUIn..',
  '...nssssssssn...',
  '...nsnsnssnSn...',
  '....nssssssn....',
  '...nnmmmmmmnn...',
  '..nMmMMMMMMmMn..',
  '..nMmbBBBBbmMn..',
  '...nbbbbbbbbn...',
  '....nbb..bbn....',
  '....nbb..bbn....',
  '....nnn..nnn....',
];

const WORKER = [
  '.....nnnnnn.....',
  '....nUUUUUUn....',
  '...nUUUUUUUUn...',
  '...nssssssssn...',
  '...nsnsnssnSn...',
  '....nssssssn....',
  '...nneeeeeenn...',
  '..nEeHHHHHHeEn..',
  '..nEeUUUUUUeEn..',
  '...nbbbbbbbbn...',
  '....nbb..bbn....',
  '....nbb..bbn....',
  '....nnn..nnn....',
];

const WORKER_GUARD = [
  '.....nnnnnn.....',
  '....nKKKKKKn....',
  '...nKIIIIIIKn...',
  '...nssssssssn...',
  '...nsnsnssnSn...',
  '....nssssssn....',
  '..inmmMMMMmmn...',
  '.iIinmMMMMmmn...',
  '..inbbBBBBbbn...',
  '...nbbbbbbbbn...',
  '....nbb..bbn....',
  '....nbb..bbn....',
  '....nnn..nnn....',
];

const GUIDE = [
  '......n88n......',
  '.....n8KK8n.....',
  '...nnZZZZZZnn...',
  '...nSSSSSSSSn...',
  '...nSnsnssnSn...',
  '....nSSSSSSn....',
  '..in88BBBB88n...',
  '.iIin8BllB88n...',
  '..inbBBBBBBbn...',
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

const BOAR = [
  '....nnnnnnnn....',
  '..nnbbbbbbbbnn..',
  '.nbbBBBBBBBBbbn.',
  '.nbnBbbBBbbBnbn.',
  'nIIbbbbbbbbbbIIn',
  'nIbbbnbbbbnbbbn.',
  '.nbbbbBBBBbbbbn.',
  '..nbb..nn..bbn..',
  '..nnn......nnn..',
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

const SCORPION = [
  '..........nnn...',
  '.........nyYYn..',
  '........n9nn9n..',
  '.nn....n9n......',
  'n99n..n999nnn...',
  '.n9nnnn999999nn.',
  '..n99993333999n.',
  '...n9n9n..n9n9n.',
  '...nnn......nnn.',
];

const ZOMBIE = [
  '.....nnnnnn.....',
  '....nNNNNNNn....',
  '...nNNNNLLLLn...',
  '...nNnNNNnNLn...',
  '....nNNNNNNn....',
  '..nnNkkkkkkNnn..',
  '.nNNnkKKKKknNNn.',
  '..nnnkKKKKknnn..',
  '....nkk..kkn....',
  '....nkk..kkn....',
  '....nnn..nnn....',
];

const RAIDER = [
  '.....nn88nn.....',
  '....n8RRRR8n....',
  '...nSSSSSSSSn...',
  '...nSnsnssnSn...',
  '....nSSSSSSn....',
  '..innRRRRRRnn...',
  '.iIinBBBBBBBn...',
  '..innbbbbbbbn...',
  '....nbb..bbn....',
  '....nnn..nnn....',
];

const MARAUDER = [
  '.....nnnnnn.....',
  '....n444444n....',
  '...nSSSSSSSSn...',
  '...nSnsnssnSn...',
  '....nSSSSSSn....',
  '..nnrrrrrrrrnn..',
  '.n77rrrrrrrr77n.',
  '..nn55555555nn..',
  '....n44..44n....',
  '....nnn..nnn....',
];

export function registerUnitTextures(scene: Phaser.Scene): void {
  registerPixelTexture(scene, 'unit_hero', HERO, 2);
  registerPixelTexture(scene, 'unit_scientist', SCIENTIST, 2);
  registerPixelTexture(scene, 'unit_worker', WORKER, 2);
  registerPixelTexture(scene, 'unit_guard', WORKER_GUARD, 2);
  registerPixelTexture(scene, 'unit_guide', GUIDE, 2);
  registerPixelTexture(scene, 'crt_fox', FOX, 2);
  registerPixelTexture(scene, 'crt_lone_wolf', WOLF, 2);
  registerPixelTexture(scene, 'crt_boar', BOAR, 2);
  registerPixelTexture(scene, 'crt_bear', BEAR, 2);
  registerPixelTexture(scene, 'crt_scorpion', SCORPION, 2);
  registerPixelTexture(scene, 'crt_zombie', ZOMBIE, 2);
  registerPixelTexture(scene, 'crt_raider', RAIDER, 2);
  registerPixelTexture(scene, 'crt_marauder', MARAUDER, 2);
}
