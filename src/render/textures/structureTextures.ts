import Phaser from 'phaser';
import { registerPixelTexture } from './pixelPainter.ts';

const HEARTH_OFF = [
  '.....nnnnnn.....',
  '...nnKKKKKKnn...',
  '..nKKbBllBbKKn..',
  '..nKbllllllBKn..',
  '..nKKbbbbbbKKn..',
  '...nnKKKKKKnn...',
  '.....nnnnnn.....',
];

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

const BASE_CAMP = [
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

const BASE_HOUSE_RUIN = [
  '.......nnnn...........',
  '.....nnbbbbbnn........',
  '....nbBBbbbbBbn.......',
  '...nbllbb..nnbbn......',
  '..nBbbbnn..nKbbBn.....',
  '.nbbbbBbn..nbbbbbn....',
  '.nBbbbBbn..nbbbBbn....',
  '.nnnnnnnnnnnnnnnnn....',
];

const BASE_HOUSE_BUILT = [
  '.......nnnnnnnn.......',
  '.....nnRRRRRRRRnn.....',
  '....nRRRRrrrrRRRRn....',
  '...nRRRrrrrrrrrRRRn...',
  '..nRRRRrrrrrrrrRRRRn..',
  '.nBBBBBBBBBBBBBBBBBBn.',
  '.nBllllBYYnnYYBllllBn.',
  '.nBllllBYYnnYYBllllBn.',
  '.nBbbbbBnnbbnnBbbbbBn.',
  '.nBbbbbBnbBBbnBbbbbBn.',
  '.nnnnnnnnnnnnnnnnnnnn.',
];

const BASE_PLANE_RUIN = [
  '......nnnnnn..........',
  '....nnIIIIIInnnn......',
  '..nnIIMMMMMMKKIInn....',
  '.nIIMMMMkkMMMMMMIIn...',
  'nIMMmmKKkkkkMMmiIIn...',
  '.nKKkkkkkKKKkkkkKKn...',
  '..nnnnnnnnnnnnnnnn....',
];

const BASE_PLANE_BUILT = [
  '.........nn...........',
  '.........yI...........',
  '......nnnIInnn........',
  '....nnIIMMMMIInnnn....',
  '..nnIIMMYyYMMMIIMMn...',
  '.nIIMMMMYyYMMMMMMIIn..',
  'nIMMMMMBBBBBBMMMIIMn..',
  '.nKKKKKbbbbbbKKKKKn...',
  '..nnnnnnnnnnnnnnnn....',
];

const BASE_SWAMP_RUIN = [
  '....nnnn....nnnn....',
  '...nBBBBnnnnBBBBn...',
  '..nbllllbbbbllllbn..',
  '..nbb..bbbbbb..bbn..',
  '..nBn..nBbbBn..nBn..',
  '..nnn..nnnnnn..nnn..',
];

const BASE_SWAMP_BUILT = [
  '.....nnnnnnnnnn.....',
  '...nnPPPPPPPPPPnn...',
  '..nPPttPPPPPPttPPn..',
  '.nBBBBBBBBBBBBBBBBn.',
  '.nBllYYBnnbbnnBllBn.',
  '.nBbbbbbnbBBbnBbbBn.',
  '.nnnnnnnnnnnnnnnnnn.',
  '..nBn..........nBn..',
  '..nnn..........nnn..',
];

const BASE_MOUNTAIN_RUIN = [
  '......nnnnnn......',
  '....nnKKKKKKnn....',
  '...nKIIIIKKKKKn...',
  '..nKbbKKKKkk..nn..',
  '.nbbbbKKkKK..nbBn.',
  '.nbbbbKKKKn..nbbn.',
  '.nnnnnnnnnnnnnnnn.',
];

const BASE_MOUNTAIN_BUILT = [
  '......nnnnnnnn......',
  '....nnIIIIIIIIkn....',
  '...nIIzzzzzzIIKKn...',
  '..nIIIIIIIIIIIKKKn..',
  '.nKKKKKKKKKKKKKKKKn.',
  '.nKKllKYYnnYYKllKKn.',
  '.nKKbbKnnBBnnKbbKKn.',
  '.nnnnnnnnnnnnnnnnnn.',
];

const BASE_DESERT_RUIN = [
  '.....nnnnnnnnnn.....',
  '...nn2222222222nn...',
  '..n22KKKKKKK33222n..',
  '.n22Kkkkkk2233..22n.',
  '.n33KKKK222222..33n.',
  '.nnnnnnnnnnnnnnnnnn.',
];

const BASE_DESERT_BUILT = [
  '....nnnnnnnnnnnn....',
  '...nKKKKKKKKKKKKn...',
  '..nKiiiKKKKKK88iKn..',
  '.nKKKK22222222KKKKn.',
  '.nK22K8nnKKKKnn22Kn.',
  '.nK33KnnKKKKKKn33Kn.',
  '.nnnnnnnnnnnnnnnnnn.',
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

const CAPTIVE_CAGE = [
  '....nnnnnnnnnn....',
  '...nBbbbbbbbbBn...',
  '...nb..nIIn..bn...',
  '...nb..ssss..bn...',
  '...nbnnmmMMnnbn...',
  '...nBnnBBBBnnBn...',
  '...nnnnnnnnnnnn...',
];

const RAIN_CANOPY = [
  '...nnnnnnnnnnnnnn...',
  '..nBBBBBBBBBBBBBBn..',
  '.nBllllllllllllllBn.',
  '.nbbbbbbbbbbbbbbbbn.',
  '.nBn............nBn.',
  '.nBn............nBn.',
  '.nnn............nnn.',
];

const LOOT_BAG = [
  '......nnnn......',
  '.....nyYYyn.....',
  '....nnBBBBnn....',
  '...nBllllllBn...',
  '..nBllllllllBn..',
  '..nBBbbbbbbBBn..',
  '...nbbbbbbbbn...',
  '....nnnnnnnn....',
];

export function registerStructureTextures(scene: Phaser.Scene): void {
  registerPixelTexture(scene, 'hearth_off', HEARTH_OFF, 2);
  registerPixelTexture(scene, 'hearth_lit_1', HEARTH_LIT_1, 2);
  registerPixelTexture(scene, 'hearth_lit_2', HEARTH_LIT_2, 2);
  registerPixelTexture(scene, 'base_camp', BASE_CAMP, 2);
  registerPixelTexture(scene, 'base_forest_house_0', BASE_HOUSE_RUIN, 2);
  registerPixelTexture(scene, 'base_forest_house_1', BASE_HOUSE_BUILT, 2);
  registerPixelTexture(scene, 'base_crashed_plane_0', BASE_PLANE_RUIN, 2);
  registerPixelTexture(scene, 'base_crashed_plane_1', BASE_PLANE_BUILT, 2);
  registerPixelTexture(scene, 'base_swamp_station_0', BASE_SWAMP_RUIN, 2);
  registerPixelTexture(scene, 'base_swamp_station_1', BASE_SWAMP_BUILT, 2);
  registerPixelTexture(scene, 'base_mountain_cabin_0', BASE_MOUNTAIN_RUIN, 2);
  registerPixelTexture(scene, 'base_mountain_cabin_1', BASE_MOUNTAIN_BUILT, 2);
  registerPixelTexture(scene, 'base_desert_bunker_0', BASE_DESERT_RUIN, 2);
  registerPixelTexture(scene, 'base_desert_bunker_1', BASE_DESERT_BUILT, 2);
  registerPixelTexture(scene, 'tribe_camp', TRIBE_CAMP, 2);
  registerPixelTexture(scene, 'captive_cage', CAPTIVE_CAGE, 2);
  registerPixelTexture(scene, 'bld_rain_canopy', RAIN_CANOPY, 2);
  registerPixelTexture(scene, 'loot_bag', LOOT_BAG, 2);
}
