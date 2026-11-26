// Fischer Random (Chess960) Scharnagl Position Generator (IDs 0..959, where 518 = Standard Chess)

const KNIGHT_PAIRS = [
  [0, 1], [0, 2], [0, 3], [0, 4],
  [1, 2], [1, 3], [1, 4],
  [2, 3], [2, 4],
  [3, 4],
];

export const STANDARD_960_ID = 518;

export function generateChess960BackRank(id) {
  const n = ((Math.floor(id) % 960) + 960) % 960;
  const rank = new Array(8).fill(null);

  // 1. Light-square bishop on b, d, f, h (indices 1, 3, 5, 7)
  const n2 = Math.floor(n / 4);
  const b1 = n % 4;
  rank[b1 * 2 + 1] = 'B';

  // 2. Dark-square bishop on a, c, e, g (indices 0, 2, 4, 6)
  const n3 = Math.floor(n2 / 4);
  const b2 = n2 % 4;
  rank[b2 * 2] = 'B';

  // 3. Queen on one of the 6 remaining empty squares
  const n4 = Math.floor(n3 / 6);
  let qIdx = n3 % 6;
  for (let i = 0; i < 8; i++) {
    if (rank[i] === null) {
      if (qIdx === 0) {
        rank[i] = 'Q';
        break;
      }
      qIdx--;
    }
  }

  // 4. Two Knights placed among the 5 remaining empty squares (n4 in 0..9)
  const [k1, k2] = KNIGHT_PAIRS[n4];
  const emptyAfterQueen = [];
  for (let i = 0; i < 8; i++) {
    if (rank[i] === null) emptyAfterQueen.push(i);
  }
  rank[emptyAfterQueen[k1]] = 'N';
  rank[emptyAfterQueen[k2]] = 'N';

  // 5. Remaining 3 empty squares MUST be Rook, King, Rook in order
  const finalThree = [];
  for (let i = 0; i < 8; i++) {
    if (rank[i] === null) finalThree.push(i);
  }
  rank[finalThree[0]] = 'R';
  rank[finalThree[1]] = 'K';
  rank[finalThree[2]] = 'R';

  return rank;
}

export function generateChess960Fen(id = null) {
  const posId = id === null || id === undefined
    ? Math.floor(Math.random() * 960)
    : ((Math.floor(id) % 960) + 960) % 960;

  const whiteRank = generateChess960BackRank(posId).join('');
  const blackRank = whiteRank.toLowerCase();
  const fen = `${blackRank}/pppppppp/8/8/8/8/PPPPPPPP/${whiteRank} w KQkq - 0 1`;

  return { id: posId, fen, whiteRank };
}
