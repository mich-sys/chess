// Classic 40-space Monopoly board definitions, color groups, grid geometry, and player tokens.

export const COLOR_GROUPS = {
  brown: { name: 'Brown', hex: '#8b4a2b', houseCost: 50, tiles: [1, 3] },
  lightBlue: { name: 'Light Blue', hex: '#6ec4e8', houseCost: 50, tiles: [6, 8, 9] },
  pink: { name: 'Pink', hex: '#d9488f', houseCost: 100, tiles: [11, 13, 14] },
  orange: { name: 'Orange', hex: '#e87d24', houseCost: 100, tiles: [16, 18, 19] },
  red: { name: 'Red', hex: '#d9363e', houseCost: 150, tiles: [21, 23, 24] },
  yellow: { name: 'Yellow', hex: '#e6c229', houseCost: 150, tiles: [26, 27, 29] },
  green: { name: 'Green', hex: '#28965a', houseCost: 200, tiles: [31, 32, 34] },
  darkBlue: { name: 'Dark Blue', hex: '#2b59c3', houseCost: 200, tiles: [37, 39] },
  railroad: { name: 'Railroad', hex: '#8d96a8', houseCost: 0, tiles: [5, 15, 25, 35] },
  utility: { name: 'Utility', hex: '#a4b5c4', houseCost: 0, tiles: [12, 28] },
};

export const TOKEN_PRESETS = [
  { id: 'tophat', icon: '🎩', name: 'Top Hat', color: '#d8ad5b' },
  { id: 'car', icon: '🏎️', name: 'Race Car', color: '#e05a68' },
  { id: 'dog', icon: '🐕', name: 'Scottie', color: '#5ec691' },
  { id: 'ship', icon: '🚢', name: 'Battleship', color: '#6ec4e8' },
  { id: 'boot', icon: '🥾', name: 'Boot', color: '#c48f5a' },
  { id: 'thimble', icon: '🪡', name: 'Thimble', color: '#b48ead' },
  { id: 'diamond', icon: '💎', name: 'Diamond', color: '#7ad4ff' },
  { id: 'crown', icon: '👑', name: 'Crown', color: '#f2c94c' },
];

export const PLAYER_COLORS = [
  { id: 'gold', name: 'Gold', hex: '#d8ad5b' },
  { id: 'crimson', name: 'Crimson', hex: '#e05a68' },
  { id: 'emerald', name: 'Emerald', hex: '#5ec691' },
  { id: 'sky', name: 'Sky', hex: '#5bb8f5' },
  { id: 'violet', name: 'Violet', hex: '#a78bfa' },
  { id: 'amber', name: 'Amber', hex: '#f59e0b' },
  { id: 'rose', name: 'Rose', hex: '#f472b6' },
  { id: 'teal', name: 'Teal', hex: '#2dd4bf' },
];

// Explicit 11x11 CSS Grid placement (1-indexed row, col) and edge orientation.
// Tiles 0..10: bottom row (col 11 -> 1, row 11)
// Tiles 11..19: left column (row 10 -> 2, col 1)
// Tiles 20..30: top row (col 1 -> 11, row 1)
// Tiles 31..39: right column (row 2 -> 10, col 11)
export function getTileGridCoords(index) {
  if (index === 0) return { row: 11, col: 11, edge: 'corner' };
  if (index > 0 && index < 10) return { row: 11, col: 11 - index, edge: 'bottom' };
  if (index === 10) return { row: 11, col: 1, edge: 'corner' };
  if (index > 10 && index < 20) return { row: 11 - (index - 10), col: 1, edge: 'left' };
  if (index === 20) return { row: 1, col: 1, edge: 'corner' };
  if (index > 20 && index < 30) return { row: 1, col: 1 + (index - 20), edge: 'top' };
  if (index === 30) return { row: 1, col: 11, edge: 'corner' };
  return { row: 1 + (index - 30), col: 11, edge: 'right' };
}

const RAW_TILES = [
  { id: 0, name: 'GO', shortName: 'GO', type: 'go', subtitle: 'Collect $200' },
  {
    id: 1, name: 'Mediterranean Avenue', shortName: 'Med. Ave', type: 'property', group: 'brown',
    price: 60, mortgage: 30, houseCost: 50, rents: [2, 10, 30, 90, 160, 250],
  },
  { id: 2, name: 'Community Chest', shortName: 'Chest', type: 'chest' },
  {
    id: 3, name: 'Baltic Avenue', shortName: 'Baltic Ave', type: 'property', group: 'brown',
    price: 60, mortgage: 30, houseCost: 50, rents: [4, 20, 60, 180, 320, 450],
  },
  { id: 4, name: 'Income Tax', shortName: 'Income Tax', type: 'tax', amount: 200 },
  {
    id: 5, name: 'Reading Railroad', shortName: 'Reading RR', type: 'railroad', group: 'railroad',
    price: 200, mortgage: 100, rents: [25, 50, 100, 200],
  },
  {
    id: 6, name: 'Oriental Avenue', shortName: 'Oriental', type: 'property', group: 'lightBlue',
    price: 100, mortgage: 50, houseCost: 50, rents: [6, 30, 90, 270, 400, 550],
  },
  { id: 7, name: 'Chance', shortName: 'Chance', type: 'chance' },
  {
    id: 8, name: 'Vermont Avenue', shortName: 'Vermont', type: 'property', group: 'lightBlue',
    price: 100, mortgage: 50, houseCost: 50, rents: [6, 30, 90, 270, 400, 550],
  },
  {
    id: 9, name: 'Connecticut Avenue', shortName: 'Conn. Ave', type: 'property', group: 'lightBlue',
    price: 120, mortgage: 60, houseCost: 50, rents: [8, 40, 100, 300, 450, 600],
  },
  { id: 10, name: 'Just Visiting / In Jail', shortName: 'Jail', type: 'jail' },
  {
    id: 11, name: 'St. Charles Place', shortName: 'St. Charles', type: 'property', group: 'pink',
    price: 140, mortgage: 70, houseCost: 100, rents: [10, 50, 150, 450, 625, 750],
  },
  {
    id: 12, name: 'Electric Company', shortName: 'Electric Co', type: 'utility', group: 'utility',
    price: 150, mortgage: 75,
  },
  {
    id: 13, name: 'States Avenue', shortName: 'States Ave', type: 'property', group: 'pink',
    price: 140, mortgage: 70, houseCost: 100, rents: [10, 50, 150, 450, 625, 750],
  },
  {
    id: 14, name: 'Virginia Avenue', shortName: 'Virginia', type: 'property', group: 'pink',
    price: 160, mortgage: 80, houseCost: 100, rents: [12, 60, 180, 500, 700, 900],
  },
  {
    id: 15, name: 'Pennsylvania Railroad', shortName: 'Penn. RR', type: 'railroad', group: 'railroad',
    price: 200, mortgage: 100, rents: [25, 50, 100, 200],
  },
  {
    id: 16, name: 'St. James Place', shortName: 'St. James', type: 'property', group: 'orange',
    price: 180, mortgage: 90, houseCost: 100, rents: [14, 70, 200, 550, 750, 950],
  },
  { id: 17, name: 'Community Chest', shortName: 'Chest', type: 'chest' },
  {
    id: 18, name: 'Tennessee Avenue', shortName: 'Tennessee', type: 'property', group: 'orange',
    price: 180, mortgage: 90, houseCost: 100, rents: [14, 70, 200, 550, 750, 950],
  },
  {
    id: 19, name: 'New York Avenue', shortName: 'New York', type: 'property', group: 'orange',
    price: 200, mortgage: 100, houseCost: 100, rents: [16, 80, 220, 600, 800, 1000],
  },
  { id: 20, name: 'Free Parking', shortName: 'Free Park', type: 'parking' },
  {
    id: 21, name: 'Kentucky Avenue', shortName: 'Kentucky', type: 'property', group: 'red',
    price: 220, mortgage: 110, houseCost: 150, rents: [18, 90, 250, 700, 875, 1050],
  },
  { id: 22, name: 'Chance', shortName: 'Chance', type: 'chance' },
  {
    id: 23, name: 'Indiana Avenue', shortName: 'Indiana', type: 'property', group: 'red',
    price: 220, mortgage: 110, houseCost: 150, rents: [18, 90, 250, 700, 875, 1050],
  },
  {
    id: 24, name: 'Illinois Avenue', shortName: 'Illinois', type: 'property', group: 'red',
    price: 240, mortgage: 120, houseCost: 150, rents: [20, 100, 300, 750, 925, 1100],
  },
  {
    id: 25, name: 'B. & O. Railroad', shortName: 'B. & O. RR', type: 'railroad', group: 'railroad',
    price: 200, mortgage: 100, rents: [25, 50, 100, 200],
  },
  {
    id: 26, name: 'Atlantic Avenue', shortName: 'Atlantic', type: 'property', group: 'yellow',
    price: 260, mortgage: 130, houseCost: 150, rents: [22, 110, 330, 800, 975, 1150],
  },
  {
    id: 27, name: 'Ventnor Avenue', shortName: 'Ventnor', type: 'property', group: 'yellow',
    price: 260, mortgage: 130, houseCost: 150, rents: [22, 110, 330, 800, 975, 1150],
  },
  {
    id: 28, name: 'Water Works', shortName: 'Water Wks', type: 'utility', group: 'utility',
    price: 150, mortgage: 75,
  },
  {
    id: 29, name: 'Marvin Gardens', shortName: 'Marvin Gdn', type: 'property', group: 'yellow',
    price: 280, mortgage: 140, houseCost: 150, rents: [24, 120, 360, 850, 1025, 1200],
  },
  { id: 30, name: 'Go To Jail', shortName: 'Go To Jail', type: 'go_to_jail' },
  {
    id: 31, name: 'Pacific Avenue', shortName: 'Pacific', type: 'property', group: 'green',
    price: 300, mortgage: 150, houseCost: 200, rents: [26, 130, 390, 900, 1100, 1275],
  },
  {
    id: 32, name: 'North Carolina Avenue', shortName: 'N. Carolina', type: 'property', group: 'green',
    price: 300, mortgage: 150, houseCost: 200, rents: [26, 130, 390, 900, 1100, 1275],
  },
  { id: 33, name: 'Community Chest', shortName: 'Chest', type: 'chest' },
  {
    id: 34, name: 'Pennsylvania Avenue', shortName: 'Penn. Ave', type: 'property', group: 'green',
    price: 320, mortgage: 160, houseCost: 200, rents: [28, 150, 450, 1000, 1200, 1400],
  },
  {
    id: 35, name: 'Short Line', shortName: 'Short Line', type: 'railroad', group: 'railroad',
    price: 200, mortgage: 100, rents: [25, 50, 100, 200],
  },
  { id: 36, name: 'Chance', shortName: 'Chance', type: 'chance' },
  {
    id: 37, name: 'Park Place', shortName: 'Park Place', type: 'property', group: 'darkBlue',
    price: 350, mortgage: 175, houseCost: 200, rents: [35, 175, 500, 1100, 1300, 1500],
  },
  { id: 38, name: 'Luxury Tax', shortName: 'Luxury Tax', type: 'tax', amount: 100 },
  {
    id: 39, name: 'Boardwalk', shortName: 'Boardwalk', type: 'property', group: 'darkBlue',
    price: 400, mortgage: 200, houseCost: 200, rents: [50, 200, 600, 1400, 1700, 2000],
  },
];

export const BOARD_TILES = RAW_TILES.map((tile) => ({
  ...tile,
  ...getTileGridCoords(tile.id),
  colorHex: tile.group ? COLOR_GROUPS[tile.group].hex : null,
}));

export const OWNABLE_TYPES = new Set(['property', 'railroad', 'utility']);
export const BUILDABLE_GROUPS = ['brown', 'lightBlue', 'pink', 'orange', 'red', 'yellow', 'green', 'darkBlue'];
