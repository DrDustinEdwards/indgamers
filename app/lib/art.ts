// The brand's own sprites, in the grid format app/lib/sprite.ts reads. The controller is the logo's mark: its cross
// and its button cluster are mint, as the Roblox group's icon draws them.
import { parseSprite, type Sprite } from "./sprite";

const grid = (...rows: string[]): Sprite => parseSprite(rows.join("\n"));

export const CONTROLLER = grid(
  "..########..",
  ".##########.",
  "##m#####m###",
  "#mmm###m#m##",
  "##m#####m###",
  "############",
  ".##......##.",
);

/** The strip under the home page's first section: the brand's brackets around one sprite after another. */
export const STRIP: ReadonlyArray<{ name: string; sprite: Sprite }> = [
  {
    name: "heart",
    sprite: grid(
      ".###...###.",
      "#####.#####",
      "###########",
      "###########",
      ".#########.",
      "..#######..",
      "...#####...",
      "....###....",
      ".....#.....",
    ),
  },
  {
    name: "sword",
    sprite: grid(
      "........##",
      ".......###",
      "......###.",
      ".....###..",
      "#...###...",
      "##.###....",
      ".####.....",
      "..###.....",
      ".#..##....",
      "#....#....",
    ),
  },
  {
    name: "star",
    sprite: grid(
      ".....#.....",
      "....###....",
      "....###....",
      "###########",
      ".#########.",
      "..#######..",
      "...#####...",
      "..###.###..",
      "..##...##..",
      ".##.....##.",
    ),
  },
  {
    name: "crown",
    sprite: grid(
      "#....#....#",
      "##...#...##",
      "###.###.###",
      "###########",
      "###########",
      "###########",
    ),
  },
  {
    name: "ghost",
    sprite: grid(
      "..#####..",
      ".#######.",
      "#########",
      "##.###.##",
      "##.###.##",
      "#########",
      "#########",
      "#########",
      "##.###.##",
      "#...#...#",
    ),
  },
  {
    name: "key",
    sprite: grid(".###......", "#...#.....", "#...######", "#...#.#.#.", ".###......"),
  },
  {
    name: "gem",
    sprite: grid(
      "...#####...",
      "..#######..",
      ".#########.",
      "###########",
      ".#########.",
      "..#######..",
      "...#####...",
      "....###....",
      ".....#.....",
    ),
  },
  {
    name: "mushroom",
    sprite: grid(
      "...####...",
      "..######..",
      ".##.##.##.",
      "##########",
      "...####...",
      "...####...",
      "...####...",
      "..######..",
    ),
  },
  {
    name: "shield",
    sprite: grid(
      "#########",
      "####.####",
      "####.####",
      "#.......#",
      "####.####",
      "####.####",
      ".#######.",
      ".#######.",
      "..#####..",
      "...###...",
      "....#....",
    ),
  },
];
