// Authentic 16 Chance cards and 16 Community Chest cards + deterministic Fisher-Yates shuffle.

export const CHANCE_CARDS = [
  {
    id: 'ch_go',
    deck: 'chance',
    text: 'Advance to GO (Collect $200)',
    effect: { type: 'move_to', target: 0, collectGo: true },
  },
  {
    id: 'ch_illinois',
    deck: 'chance',
    text: 'Advance to Illinois Avenue. If you pass GO, collect $200.',
    effect: { type: 'move_to', target: 24, collectGo: true },
  },
  {
    id: 'ch_st_charles',
    deck: 'chance',
    text: 'Advance to St. Charles Place. If you pass GO, collect $200.',
    effect: { type: 'move_to', target: 11, collectGo: true },
  },
  {
    id: 'ch_utility',
    deck: 'chance',
    text: 'Advance token to nearest Utility. If unowned, you may buy it. If owned, roll dice and pay owner 10× amount thrown.',
    effect: { type: 'move_nearest', targetType: 'utility', multiplier: 10 },
  },
  {
    id: 'ch_rr_1',
    deck: 'chance',
    text: 'Advance token to the nearest Railroad and pay owner twice the rental to which they are otherwise entitled.',
    effect: { type: 'move_nearest', targetType: 'railroad', multiplier: 2 },
  },
  {
    id: 'ch_rr_2',
    deck: 'chance',
    text: 'Advance to the nearest Railroad. If unowned, you may buy it; if owned, pay owner twice the rental.',
    effect: { type: 'move_nearest', targetType: 'railroad', multiplier: 2 },
  },
  {
    id: 'ch_dividend',
    deck: 'chance',
    text: 'Bank pays you dividend of $50.',
    effect: { type: 'cash', amount: 50 },
  },
  {
    id: 'ch_jail_free',
    deck: 'chance',
    text: 'Get Out of Jail Free. This card may be kept until needed or traded.',
    effect: { type: 'jail_free' },
  },
  {
    id: 'ch_back_3',
    deck: 'chance',
    text: 'Go Back 3 Spaces.',
    effect: { type: 'move_relative', delta: -3 },
  },
  {
    id: 'ch_go_to_jail',
    deck: 'chance',
    text: 'Go directly to Jail. Do not pass GO, do not collect $200.',
    effect: { type: 'go_to_jail' },
  },
  {
    id: 'ch_repairs',
    deck: 'chance',
    text: 'Make general repairs on all your property: For each house pay $25, for each hotel pay $100.',
    effect: { type: 'repairs', perHouse: 25, perHotel: 100 },
  },
  {
    id: 'ch_speeding',
    deck: 'chance',
    text: 'Speeding fine $15.',
    effect: { type: 'cash', amount: -15 },
  },
  {
    id: 'ch_reading',
    deck: 'chance',
    text: 'Take a trip to Reading Railroad. If you pass GO, collect $200.',
    effect: { type: 'move_to', target: 5, collectGo: true },
  },
  {
    id: 'ch_boardwalk',
    deck: 'chance',
    text: 'Take a walk on the Boardwalk. Advance token to Boardwalk.',
    effect: { type: 'move_to', target: 39, collectGo: true },
  },
  {
    id: 'ch_chairman',
    deck: 'chance',
    text: 'You have been elected Chairman of the Board. Pay each player $50.',
    effect: { type: 'pay_each_player', amount: 50 },
  },
  {
    id: 'ch_loan_matures',
    deck: 'chance',
    text: 'Your building loan matures. Collect $150.',
    effect: { type: 'cash', amount: 150 },
  },
];

export const CHEST_CARDS = [
  {
    id: 'cc_go',
    deck: 'chest',
    text: 'Advance to GO (Collect $200).',
    effect: { type: 'move_to', target: 0, collectGo: true },
  },
  {
    id: 'cc_bank_error',
    deck: 'chest',
    text: 'Bank error in your favor. Collect $200.',
    effect: { type: 'cash', amount: 200 },
  },
  {
    id: 'cc_doctor',
    deck: 'chest',
    text: "Doctor's fee. Pay $50.",
    effect: { type: 'cash', amount: -50 },
  },
  {
    id: 'cc_stock',
    deck: 'chest',
    text: 'From sale of stock you get $50.',
    effect: { type: 'cash', amount: 50 },
  },
  {
    id: 'cc_jail_free',
    deck: 'chest',
    text: 'Get Out of Jail Free. This card may be kept until needed or traded.',
    effect: { type: 'jail_free' },
  },
  {
    id: 'cc_go_to_jail',
    deck: 'chest',
    text: 'Go to Jail. Go directly to Jail, do not pass GO, do not collect $200.',
    effect: { type: 'go_to_jail' },
  },
  {
    id: 'cc_holiday_fund',
    deck: 'chest',
    text: 'Holiday fund matures. Receive $100.',
    effect: { type: 'cash', amount: 100 },
  },
  {
    id: 'cc_tax_refund',
    deck: 'chest',
    text: 'Income tax refund. Collect $20.',
    effect: { type: 'cash', amount: 20 },
  },
  {
    id: 'cc_birthday',
    deck: 'chest',
    text: 'It is your birthday. Collect $10 from every player.',
    effect: { type: 'collect_each_player', amount: 10 },
  },
  {
    id: 'cc_life_insurance',
    deck: 'chest',
    text: 'Life insurance matures. Collect $100.',
    effect: { type: 'cash', amount: 100 },
  },
  {
    id: 'cc_hospital',
    deck: 'chest',
    text: 'Pay hospital fees of $100.',
    effect: { type: 'cash', amount: -100 },
  },
  {
    id: 'cc_school',
    deck: 'chest',
    text: 'Pay school fees of $50.',
    effect: { type: 'cash', amount: -50 },
  },
  {
    id: 'cc_consultancy',
    deck: 'chest',
    text: 'Receive $25 consultancy fee.',
    effect: { type: 'cash', amount: 25 },
  },
  {
    id: 'cc_street_repairs',
    deck: 'chest',
    text: 'You are assessed for street repairs: $40 per house, $115 per hotel.',
    effect: { type: 'repairs', perHouse: 40, perHotel: 115 },
  },
  {
    id: 'cc_beauty',
    deck: 'chest',
    text: 'You have won second prize in a beauty contest. Collect $10.',
    effect: { type: 'cash', amount: 10 },
  },
  {
    id: 'cc_inherit',
    deck: 'chest',
    text: 'You inherit $100.',
    effect: { type: 'cash', amount: 100 },
  },
];

export const ALL_CARDS_BY_ID = Object.fromEntries(
  [...CHANCE_CARDS, ...CHEST_CARDS].map((c) => [c.id, c])
);

export function shuffleIds(ids, rng = Math.random) {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
