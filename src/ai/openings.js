// Curated ECO Opening Book & Live Opening Detector (UCI move sequences from standard startpos)

export const OPENING_LINES = [
  // Open Games (1. e4 e5)
  { eco: 'B00', name: "King's Pawn Opening", moves: ['e2e4'] },
  { eco: 'C20', name: "King's Pawn Game", moves: ['e2e4', 'e7e5'] },
  { eco: 'C40', name: "King's Knight Opening", moves: ['e2e4', 'e7e5', 'g1f3'] },
  { eco: 'C44', name: 'Open Game: Classical', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'] },
  { eco: 'C50', name: 'Italian Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'] },
  { eco: 'C53', name: 'Italian Game: Giuoco Piano', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d3'] },
  { eco: 'C54', name: 'Italian Game: Giuoco Piano Main Line', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d4', 'e5d4', 'c3d4', 'c5b4'] },
  { eco: 'C55', name: 'Italian Game: Two Knights Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'] },
  { eco: 'C57', name: 'Two Knights Defense: Fried Liver Attack', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'f3g5', 'd7d5', 'e4d5', 'c6a5'] },
  { eco: 'C60', name: 'Ruy Lopez', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'] },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6', 'e1g1', 'f6e4'] },
  { eco: 'C78', name: 'Ruy Lopez: Morphy Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'b7b5', 'a4b3'] },
  { eco: 'C84', name: 'Ruy Lopez: Closed Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7', 'f1e1', 'b7b5', 'a4b3', 'd7d6'] },
  { eco: 'C45', name: 'Scotch Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4'] },
  { eco: 'C42', name: "Petrov's Defense", moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6', 'e5f3', 'f6e4'] },
  { eco: 'C47', name: 'Four Knights Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'b1c3', 'g8f6'] },
  { eco: 'C25', name: 'Vienna Game', moves: ['e2e4', 'e7e5', 'b1c3', 'g8f6', 'f2f4', 'd7d5'] },
  { eco: 'C30', name: "King's Gambit", moves: ['e2e4', 'e7e5', 'f2f4', 'e5f4', 'g1f3'] },
  { eco: 'C41', name: 'Philidor Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'd2d4', 'g8f6', 'b1c3'] },

  // Semi-Open Games (Sicilian, French, Caro-Kann, Scandinavian, Pirc)
  { eco: 'B20', name: 'Sicilian Defense', moves: ['e2e4', 'c7c5'] },
  { eco: 'B23', name: 'Sicilian Defense: Closed', moves: ['e2e4', 'c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2'] },
  { eco: 'B22', name: 'Sicilian Defense: Alapin Variation', moves: ['e2e4', 'c7c5', 'c2c3', 'g8f6', 'e4e5', 'f6d5'] },
  { eco: 'B50', name: 'Sicilian Defense: Open', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3'] },
  { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'] },
  { eco: 'B70', name: 'Sicilian Defense: Dragon Variation', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'g7g6'] },
  { eco: 'B33', name: 'Sicilian Defense: Sveshnikov Variation', moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'e7e5'] },
  { eco: 'B40', name: 'Sicilian Defense: Kan/Taimanov', moves: ['e2e4', 'c7c5', 'g1f3', 'e7e6', 'd2d4', 'c5d4', 'f3d4', 'b8c6'] },

  { eco: 'C00', name: 'French Defense', moves: ['e2e4', 'e7e6'] },
  { eco: 'C02', name: 'French Defense: Advance Variation', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5', 'c7c5', 'c2c3', 'b8c6', 'g1f3'] },
  { eco: 'C11', name: 'French Defense: Classical', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6', 'c1g5', 'f8e7'] },
  { eco: 'C03', name: 'French Defense: Tarrasch Variation', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1d2', 'g8f6', 'e4e5', 'f6d7'] },

  { eco: 'B10', name: 'Caro-Kann Defense', moves: ['e2e4', 'c7c6'] },
  { eco: 'B12', name: 'Caro-Kann Defense: Advance Variation', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4e5', 'c8f5', 'g1f3', 'e7e6'] },
  { eco: 'B18', name: 'Caro-Kann Defense: Classical Variation', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'c8f5', 'e4g3', 'f5g6'] },
  { eco: 'B13', name: 'Caro-Kann Defense: Exchange Variation', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4d5', 'c6d5', 'f1d3', 'b8c6'] },

  { eco: 'B01', name: 'Scandinavian Defense', moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5', 'd2d4', 'g8f6'] },
  { eco: 'B07', name: 'Pirc Defense', moves: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'g1f3', 'f8g7'] },
  { eco: 'B02', name: "Alekhine's Defense", moves: ['e2e4', 'g8f6', 'e4e5', 'f6d5', 'd2d4', 'd7d6'] },

  // Closed & Queen's Pawn Games (1. d4)
  { eco: 'A40', name: "Queen's Pawn Opening", moves: ['d2d4'] },
  { eco: 'D00', name: "Queen's Pawn Game", moves: ['d2d4', 'd7d5'] },
  { eco: 'D02', name: 'London System', moves: ['d2d4', 'd7d5', 'g1f3', 'g8f6', 'c1f4', 'e7e6', 'e2e3', 'c7c5', 'c2c3'] },
  { eco: 'A48', name: 'London System: Indian Setup', moves: ['d2d4', 'g8f6', 'c1f4', 'g7g6', 'e2e3', 'f8g7', 'g1f3', 'e8g8'] },
  { eco: 'D06', name: "Queen's Gambit", moves: ['d2d4', 'd7d5', 'c2c4'] },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: ['d2d4', 'd7d5', 'c2c4', 'd5c4', 'g1f3', 'g8f6', 'e2e3', 'e7e6', 'f1c4'] },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6'] },
  { eco: 'D37', name: "Queen's Gambit Declined: Classical", moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'g1f3', 'f8e7', 'c1f4', 'e8g8'] },
  { eco: 'D53', name: "Queen's Gambit Declined: Orthodox", moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5', 'f8e7', 'e2e3', 'e8g8'] },
  { eco: 'D10', name: 'Slav Defense', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'd5c4', 'a2a4', 'c8f5'] },
  { eco: 'D45', name: 'Semi-Slav Defense', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'e7e6', 'e2e3', 'b8d7'] },

  // Indian Defenses (1. d4 Nf6)
  { eco: 'A45', name: 'Indian Game', moves: ['d2d4', 'g8f6'] },
  { eco: 'E60', name: "King's Indian Defense", moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'g1f3', 'e8g8'] },
  { eco: 'D85', name: 'Grünfeld Defense', moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5', 'c4d5', 'f6d5', 'e2e4', 'd5c3', 'b2c3'] },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'e2e3', 'e8g8', 'f1d3', 'd7d5'] },
  { eco: 'E15', name: "Queen's Indian Defense", moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g1f3', 'b7b6', 'g2g3', 'c8b7', 'f1g2'] },
  { eco: 'E00', name: 'Catalan Opening', moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g2g3', 'd7d5', 'f1g2', 'f8e7', 'g1f3', 'e8g8'] },
  { eco: 'A80', name: 'Dutch Defense', moves: ['d2d4', 'f7f5', 'g2g3', 'g8f6', 'f1g2', 'e7e6', 'g1f3'] },

  // Flank Openings (English, Réti, King's Indian Attack)
  { eco: 'A10', name: 'English Opening', moves: ['c2c4'] },
  { eco: 'A20', name: 'English Opening: Reversed Sicilian', moves: ['c2c4', 'e7e5', 'b1c3', 'g8f6', 'g1f3', 'b8c6', 'g2g3'] },
  { eco: 'A30', name: 'English Opening: Symmetrical', moves: ['c2c4', 'c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2', 'f8g7'] },
  { eco: 'A04', name: 'Zukertort / Réti Opening', moves: ['g1f3'] },
  { eco: 'A09', name: 'Réti Opening', moves: ['g1f3', 'd7d5', 'c2c4', 'd5c4', 'e2e3', 'g8f6', 'f1c4'] },
  { eco: 'A07', name: "King's Indian Attack", moves: ['g1f3', 'd7d5', 'g2g3', 'g8f6', 'f1g2', 'c7c6', 'e1g1'] },
  { eco: 'A01', name: 'Nimzowitsch-Larsen Attack', moves: ['b2b3', 'e7e5', 'c1b2', 'b8c6'] },
];

export function detectOpening(uciMoves, isStandardStart = true) {
  if (!isStandardStart || !uciMoves || uciMoves.length === 0) return null;

  let bestMatch = null;
  for (const line of OPENING_LINES) {
    if (line.moves.length > uciMoves.length) continue;
    let matches = true;
    for (let i = 0; i < line.moves.length; i++) {
      if (line.moves[i] !== uciMoves[i]) {
        matches = false;
        break;
      }
    }
    if (matches && (!bestMatch || line.moves.length > bestMatch.moves.length)) {
      bestMatch = line;
    }
  }

  return bestMatch
    ? { eco: bestMatch.eco, name: bestMatch.name, depth: bestMatch.moves.length }
    : null;
}

export function pickBookMove(game, uciMoves, maxBookPly) {
  if (maxBookPly <= 0 || uciMoves.length >= maxBookPly) return null;

  const candidateWeights = new Map();
  const ply = uciMoves.length;

  for (const line of OPENING_LINES) {
    if (line.moves.length <= ply) continue;
    let matches = true;
    for (let i = 0; i < ply; i++) {
      if (line.moves[i] !== uciMoves[i]) {
        matches = false;
        break;
      }
    }
    if (matches) {
      const nextMoveUci = line.moves[ply];
      // Weight deeper, well-supported main lines slightly higher while keeping rich variety
      candidateWeights.set(nextMoveUci, (candidateWeights.get(nextMoveUci) || 0) + 1);
    }
  }

  if (candidateWeights.size === 0) return null;

  const validEntries = [];
  let totalWeight = 0;
  for (const [uci, weight] of candidateWeights.entries()) {
    const resolved = game.resolveMove(uci);
    if (resolved) {
      // Softly compress weights with sqrt so sidelines still appear naturally
      const w = Math.sqrt(weight) + 0.35;
      validEntries.push({ uci, raw: resolved.raw, weight: w });
      totalWeight += w;
    }
  }

  if (validEntries.length === 0) return null;

  let r = Math.random() * totalWeight;
  for (const entry of validEntries) {
    r -= entry.weight;
    if (r <= 0) return entry;
  }
  return validEntries[validEntries.length - 1];
}
