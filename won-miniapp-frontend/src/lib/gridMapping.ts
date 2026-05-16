import type { MouseEvent, RefObject } from "react";
import { createWaterSplashAction } from "../components/won/actions/waterSplash";
import { createBirdsFlyAction } from "../components/won/actions/birdsFly";
import { createButterflyAction } from "../components/won/actions/butterfly";
import { createCityEffectAction } from "../components/won/actions/cityEffect";
import { createFrogSoundAction } from "../components/won/actions/frogSound";
import { createSnowEffectAction } from "../components/won/actions/snowEffect";
import { createMountainEffectAction } from "../components/won/actions/mountainEffect";

export const mapName: string = "Seanistan, 12 February 333";
export const mapMusic: string = "/bgs/1.mp3";

export enum CellType {
  WATER = "water",
  MEADOW = "meadow",
  FOREST = "forest",
  RIVER = "river",
  CITY = "city",
  SNOW = "snow",
  MOUNTAIN = "mountain",
}

type ActionCreator = (
  rowIndex: number,
  cellIndex: number,
  containerRef: RefObject<HTMLDivElement | null>,
  wrap: (row: number, col: number, handler: (event: MouseEvent) => void) => (event: MouseEvent) => void,
  execute?: boolean
) => {
  index: number;
  execute: boolean;
  function: (event: MouseEvent) => void;
};

export const cellTypeToAction: Record<CellType, ActionCreator> = {
  [CellType.WATER]: createWaterSplashAction,
  [CellType.MEADOW]: createButterflyAction,
  [CellType.FOREST]: createBirdsFlyAction,
  [CellType.RIVER]: createFrogSoundAction,
  [CellType.CITY]: createCityEffectAction,
  [CellType.SNOW]: createSnowEffectAction,
  [CellType.MOUNTAIN]: createMountainEffectAction,
};

export enum PrizeType {
  WATER = 1,
  MEADOW = 2,
  FOREST = 3,
  RIVER = 4,
  CITY = 5,
  SNOW = 6,
  MOUNTAIN = 7,
}

export enum PrizeRarity {
  COMMON = 1,
  UNCOMMON = 2,
  RARE = 3,
  EPIC = 4,
  LEGENDARY = 5,
}

export const prizeRarityToKeyPrices: Record<PrizeRarity, number> = {
  [PrizeRarity.COMMON]: 10,
  [PrizeRarity.UNCOMMON]: 20,
  [PrizeRarity.RARE]: 30,
  [PrizeRarity.EPIC]: 40,
  [PrizeRarity.LEGENDARY]: 50,
};

export type TokensProbability = Record<`0x${string}`, number>;

const TOKEN_1 = "0xAC95D2c6F70494Fe196dcdC71132E7a4c4FcDa3F";
const TOKEN_2 = "0xCf09273418DdE1d01d8744595BC6a84d8527B44C";
const TOKEN_3 = "0xC71D7179f6854551b84b93fc009f7719326ABfc1";
const TOKEN_4 = "0x361d1d20e79de95E230a711638B61ca9Ce71D8a1";
const TOKEN_5 = "0x68A6Aa93a9B39390Bb4E04F6F521f0715AaEA9cc";
const TOKEN_6 = "0x8F9864944fCEb7f81C83C8ed57A51d697f6cEc28";

export const prizeTypeToAvailableTokens: Record<PrizeType, TokensProbability> = {
  [PrizeType.WATER]: { [TOKEN_1]: 0.3, [TOKEN_5]: 0.1 },
  [PrizeType.MEADOW]: { [TOKEN_2]: 0.2, [TOKEN_5]: 0.1 },
  [PrizeType.FOREST]: { [TOKEN_2]: 0.1, [TOKEN_4]: 0.1 },
  [PrizeType.RIVER]: { [TOKEN_4]: 0.1, [TOKEN_5]: 0.1 },
  [PrizeType.CITY]: { [TOKEN_5]: 0.1, [TOKEN_1]: 0.1 },
  [PrizeType.SNOW]: { [TOKEN_1]: 0.15, [TOKEN_4]: 0.15 },
  [PrizeType.MOUNTAIN]: { [TOKEN_2]: 0.15, [TOKEN_5]: 0.15 },
};

export const runesAddresses: string[] = [
  TOKEN_3, TOKEN_6
];

export const cellTypeToPrizeType: Record<CellType, PrizeType> = {
  [CellType.WATER]: PrizeType.WATER,
  [CellType.MEADOW]: PrizeType.MEADOW,
  [CellType.FOREST]: PrizeType.FOREST,
  [CellType.RIVER]: PrizeType.RIVER,
  [CellType.CITY]: PrizeType.CITY,
  [CellType.SNOW]: PrizeType.SNOW,
  [CellType.MOUNTAIN]: PrizeType.MOUNTAIN,
};

export const prizeTypeMessage: Record<PrizeType, string> = {
  [PrizeType.WATER]: "At the water's edge, you found a treasure chest.",
  [PrizeType.MEADOW]: "In the meadow, you found a treasure chest.",
  [PrizeType.FOREST]: "In the forest, you found a treasure chest.",
  [PrizeType.RIVER]: "By the river, you found a treasure chest.",
  [PrizeType.CITY]: "In the city, you found a treasure chest.",
  [PrizeType.SNOW]: "In the frozen tundra, you found a treasure chest.",
  [PrizeType.MOUNTAIN]: "Among the mountain peaks, you found a treasure chest.",
};

export const prizeTypeModel: Record<PrizeType, string> = {
  [PrizeType.WATER]: "/chests/model.glb",
  [PrizeType.MEADOW]: "/chests/model.glb",
  [PrizeType.FOREST]: "/chests/model.glb",
  [PrizeType.RIVER]: "/chests/model.glb",
  [PrizeType.CITY]: "/chests/model.glb",
  [PrizeType.SNOW]: "/chests/model.glb",
  [PrizeType.MOUNTAIN]: "/chests/model.glb",
};

export const gridMapping: Record<`${number}-${number}`, CellType> = {
  "0-0": CellType.WATER,
  "0-1": CellType.MEADOW,
  "0-2": CellType.RIVER,
  "0-3": CellType.FOREST,
  "0-4": CellType.RIVER,
  "0-5": CellType.MEADOW,
  "0-6": CellType.MEADOW,
  "0-7": CellType.MEADOW,
  "0-8": CellType.FOREST,
  "0-9": CellType.WATER,
  "0-10": CellType.WATER,
  "0-11": CellType.WATER,
  "0-12": CellType.WATER,

  "1-0": CellType.WATER,
  "1-1": CellType.WATER,
  "1-2": CellType.WATER,
  "1-3": CellType.FOREST,
  "1-4": CellType.RIVER,
  "1-5": CellType.MEADOW,
  "1-6": CellType.FOREST,
  "1-7": CellType.MEADOW,
  "1-8": CellType.FOREST,
  "1-9": CellType.WATER,
  "1-10": CellType.WATER,
  "1-11": CellType.WATER,
  "1-12": CellType.WATER,

  "2-0": CellType.WATER,
  "2-1": CellType.WATER,
  "2-2": CellType.MEADOW,
  "2-3": CellType.RIVER,
  "2-4": CellType.MEADOW,
  "2-5": CellType.MEADOW,
  "2-6": CellType.FOREST,
  "2-7": CellType.FOREST,
  "2-8": CellType.MEADOW,
  "2-9": CellType.MEADOW,
  "2-10": CellType.WATER,
  "2-11": CellType.WATER,
  "2-12": CellType.WATER,

  "3-0": CellType.WATER,
  "3-1": CellType.WATER,
  "3-2": CellType.MEADOW,
  "3-3": CellType.RIVER,
  "3-4": CellType.FOREST,
  "3-5": CellType.MEADOW,
  "3-6": CellType.FOREST,
  "3-7": CellType.CITY,
  "3-8": CellType.FOREST,
  "3-9": CellType.FOREST,
  "3-10": CellType.WATER,
  "3-11": CellType.WATER,
  "3-12": CellType.WATER,

  "4-0": CellType.WATER,
  "4-1": CellType.WATER,
  "4-2": CellType.WATER,
  "4-3": CellType.FOREST,
  "4-4": CellType.MEADOW,
  "4-5": CellType.MEADOW,
  "4-6": CellType.WATER,
  "4-7": CellType.WATER,
  "4-8": CellType.WATER,
  "4-9": CellType.MEADOW,
  "4-10": CellType.WATER,
  "4-11": CellType.WATER,
  "4-12": CellType.WATER,

  "5-0": CellType.WATER,
  "5-1": CellType.WATER,
  "5-2": CellType.WATER,
  "5-3": CellType.MEADOW,
  "5-4": CellType.FOREST,
  "5-5": CellType.MEADOW,
  "5-6": CellType.WATER,
  "5-7": CellType.WATER,
  "5-8": CellType.WATER,
  "5-9": CellType.WATER,
  "5-10": CellType.WATER,
  "5-11": CellType.WATER,
  "5-12": CellType.WATER,

  "6-0": CellType.WATER,
  "6-1": CellType.WATER,
  "6-2": CellType.WATER,
  "6-3": CellType.WATER,
  "6-4": CellType.FOREST,
  "6-5": CellType.FOREST,
  "6-6": CellType.MEADOW,
  "6-7": CellType.WATER,
  "6-8": CellType.FOREST,
  "6-9": CellType.WATER,
  "6-10": CellType.WATER,
  "6-11": CellType.WATER,
  "6-12": CellType.WATER,

  "7-0": CellType.WATER,
  "7-1": CellType.WATER,
  "7-2": CellType.WATER,
  "7-3": CellType.WATER,
  "7-4": CellType.FOREST,
  "7-5": CellType.MEADOW,
  "7-6": CellType.FOREST,
  "7-7": CellType.WATER,
  "7-8": CellType.WATER,
  "7-9": CellType.WATER,
  "7-10": CellType.WATER,
  "7-11": CellType.WATER,
  "7-12": CellType.WATER,

  "8-0": CellType.WATER,
  "8-1": CellType.WATER,
  "8-2": CellType.WATER,
  "8-3": CellType.WATER,
  "8-4": CellType.FOREST,
  "8-5": CellType.MEADOW,
  "8-6": CellType.FOREST,
  "8-7": CellType.WATER,
  "8-8": CellType.WATER,
  "8-9": CellType.WATER,
  "8-10": CellType.WATER,
  "8-11": CellType.WATER,
  "8-12": CellType.WATER,

  "9-0": CellType.WATER,
  "9-1": CellType.WATER,
  "9-2": CellType.WATER,
  "9-3": CellType.WATER,
  "9-4": CellType.WATER,
  "9-5": CellType.FOREST,
  "9-6": CellType.WATER,
  "9-7": CellType.WATER,
  "9-8": CellType.WATER,
  "9-9": CellType.WATER,
  "9-10": CellType.WATER,
  "9-11": CellType.WATER,
  "9-12": CellType.WATER,

  "10-0": CellType.WATER,
  "10-1": CellType.WATER,
  "10-2": CellType.WATER,
  "10-3": CellType.WATER,
  "10-4": CellType.WATER,
  "10-5": CellType.WATER,
  "10-6": CellType.WATER,
  "10-7": CellType.WATER,
  "10-8": CellType.WATER,
  "10-9": CellType.WATER,
  "10-10": CellType.WATER,
  "10-11": CellType.WATER,
  "10-12": CellType.WATER,
}

