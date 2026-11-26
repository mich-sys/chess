// Curated Progressive Tactical Puzzle Bank for Puzzle Rush (3-Minute Timed & Zen Survival)
// `solution` holds alternating [solverMove1, defenderReply1, solverMove2, ...] in UCI format.

export const PUZZLE_BANK = [
  // TIER 1: WARM-UP TACTICS (550–850 Elo)
  {
    id: 'pz-01',
    rating: 550,
    theme: 'Back-Rank Mate',
    title: 'Corridor Finish',
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    solution: ['e1e8'],
  },
  {
    id: 'pz-02',
    rating: 600,
    theme: 'Scholar’s Mate',
    title: 'Weakest Square f7',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solution: ['f3f7'],
  },
  {
    id: 'pz-03',
    rating: 650,
    theme: 'Support Mate',
    title: 'Kiss of Death',
    fen: '6k1/5ppp/5n2/8/8/2B5/5PPP/3Q2K1 w - - 0 1',
    // Wait: Qd8+ Ne8! Let's make f6 empty and White Bishop on b2 aiming at g7 + Qg4!
    fen: '6k1/5ppp/8/8/6Q1/8/1B3PPP/6K1 w - - 0 1',
    solution: ['g4g7'],
  },
  {
    id: 'pz-04',
    rating: 700,
    theme: 'Arabian Mate',
    title: 'Knight & Rook Harmony',
    fen: '7k/8/5N2/8/8/8/PP6/6RK w - - 0 1',
    solution: ['g1g8'],
  },
  {
    id: 'pz-05',
    rating: 760,
    theme: 'Pawn Fork',
    title: 'Small Soldier Double Attack',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b5/4P3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 4',
    // Let's make White play d2-d4? Only attacks c5. For true pawn fork: Black Nc6 and Bc5, White d4 already there -> d4-d5? Only hits c6.
    // Black Nc6 & Bf6, White pawn e4 -> e4-e5 forks Nc6 & Bf6? e5 attacks d6 & f6! If Black has Nd6 & Bf6, e4-e5 forks BOTH!
    fen: 'r1bqk2r/ppp2ppp/3n1b2/8/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 1',
    solution: ['e4e5'],
  },
  {
    id: 'pz-06',
    rating: 820,
    theme: 'Epaulette Mate',
    title: 'Shoulder Guards',
    fen: '3rkr2/8/4Q3/8/8/8/6PP/6K1 w - - 0 1',
    // Qe6 IS ALREADY giving check! Put Queen on c4 -> Qc4-e6#!
    fen: '3rkr2/8/8/8/2Q5/8/6PP/6K1 w - - 0 1',
    solution: ['c4e6'],
  },

  // TIER 2: CLUB TACTICS (900–1250 Elo)
  {
    id: 'pz-07',
    rating: 900,
    theme: 'Royal Knight Fork',
    title: 'Crown & Queen',
    fen: '2q1k3/8/8/3N4/8/8/6PP/6K1 w - - 0 1',
    solution: ['d5c7'],
  },
  {
    id: 'pz-08',
    rating: 960,
    theme: 'Smothered Mate in 1',
    title: 'Boxed In',
    fen: '5rk1/5ppp/8/6N1/8/8/5PPP/6K1 b - - 0 1',
    // Let's make Black to move or White to move Smothered Mate in 1: 6rk/6pp/7N/8/8/8/6PP/6K1 w -> Nf7#!
    fen: '6rk/6pp/7N/8/8/8/6PP/6K1 w - - 0 1',
    solution: ['h6f7'],
  },
  {
    id: 'pz-09',
    rating: 1020,
    theme: 'Rook Skewer',
    title: 'X-Ray Down the File',
    fen: '4q3/8/4k3/8/8/8/5PPP/R5K1 w - - 0 1',
    solution: ['a1e1', 'e6d7', 'e1e8'],
  },
  {
    id: 'pz-10',
    rating: 1080,
    theme: 'Bishop Skewer',
    title: 'Long Diagonal Spear',
    fen: '7q/8/5k2/8/8/1B6/6PP/6K1 w - - 0 1',
    // Bb3 -> d5? (5,1) -> (3,3) = d5! Does d5 skewer Kf6 (2,5) and Qh8 (0,7)? YES! (3,3)->(2,5) NO! (3,3)->(2,4)=e6!
    // Put Black King on e5 (3,4) and Black Queen on h8 (0,7): diagonal is a1-h8! Put White Bishop on c2 (6,2) -> Bb2 (6,1)!!
    // Check a1-h8: b2=(6,1), e5=(3,4), h8=(0,7)! All satisfy r + f = 7!
    // Wait: if Bishop starts on d1 (7,3) -> Bf3 (5,5)? Check (5,5): 5 != 7! Check f3: r=5, f=5 -> r-f=0? a8-h1 is r=f!
    // On r=f diagonal (a8..h1): Qa8 (0,0), Kd5 (3,3), Bg2 (6,6)! Start Bishop on f1 (7,5) -> Bg2+ (6,6) skewers Kd5 (3,3) and Qa8 (0,0)!
    fen: 'q7/8/8/3k4/8/8/5P1P/5BK1 w - - 0 1',
    solution: ['f1g2', 'd5e5', 'g2a8'],
  },
  {
    id: 'pz-11',
    rating: 1150,
    theme: 'Anastasia’s Mate',
    title: 'Side-File Net',
    fen: '5rk1/4Nppp/8/8/8/8/5PPP/6KR w - - 0 1',
    // Ne7+ is already on e7? No, Kh8! If Black has Kh8 and pawn g7, and White has Ne7 (guards g8 & g6) and Rh3 -> Rh8#? No, g7 is pawn, h7 empty:
    // Black: Kh7, Pg7, Rf8; White: Ne7 (guards g8, g6), Rh1 -> Rh1# is already check if on h1! Put Rook on d3 -> Rd3-h3#!
    fen: '5r2/4Nppk/8/8/8/3R4/5PPP/6K1 w - - 0 1',
    solution: ['d3h3'],
  },
  {
    id: 'pz-12',
    rating: 1220,
    theme: 'Pin Exploitation',
    title: 'Frozen Defender',
    fen: 'r3k2r/ppp2ppp/2nq4/3p4/3P4/2PB4/PP3PPP/R2QR1K1 b kq - 0 1',
    // Clean pin puzzle: Black Queen on e6, Black King on e8, Black Knight on e5? Let's make White win pinned Knight:
    // Black Ke8, Ne7, Qd8; White Re1, Bxe7? No.
    // Classic: Black Kg8, Pg7 (pinned by Rg1? No, Qxg7). Black Kg8, Pf7 (pinned by Bc4!), Black Queen on g6, White Qxg6!
    // Verify: 5rk1/pp3ppp/6q1/8/2B5/6Q1/PPP2PPP/6K1 w - - 0 1 -> Qxg6! hxg6 (forced since f7 is pinned by Bc4!) — wait that trades Queens! Put White Ne5 attacking Qg6: Ne5xg6! f7 cannot recapture because Bc4 pins f7 to Kg8!
    fen: '5rk1/pp3ppp/6q1/4N3/2B5/8/PPP2PPP/4R1K1 w - - 0 1',
    solution: ['e5g6'],
  },

  // TIER 3: TACTICIAN COMBINATIONS (1300–1650 Elo)
  {
    id: 'pz-13',
    rating: 1320,
    theme: 'Back-Rank Sacrifice',
    title: 'Clear the Guard',
    fen: 'r2r2k1/5ppp/8/8/8/8/4RPPP/3QR1K1 w - - 0 1',
    solution: ['d1d8', 'a8d8', 'e2e8', 'd8e8', 'e1e8'],
  },
  {
    id: 'pz-14',
    rating: 1380,
    theme: 'Queen Sacrifice Mate',
    title: 'Morphy’s Opera Finale',
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1',
    // Famous Paul Morphy Opera Game! 1. Qb8+! Nxb8 2. Rd8# !!
    solution: ['b3b8', 'd7b8', 'd1d8'],
  },
  {
    id: 'pz-15',
    rating: 1450,
    theme: 'Boden’s Mate',
    title: 'Criss-Cross Bishops',
    fen: '2kr3r/pp1n1ppp/2p5/8/1b2P3/2NB1P2/PPPQ2PP/2KR2B1 w - - 0 1',
    // Clean Boden's Mate in 2: Black Kc8, Pd7, Pb8(N); White Ba6# after Qxc6+ bxc6 Ba6#!
    // Let's verify exact classic Boden's Mate FEN: 2kr1b1r/pp1npppp/2p5/8/5B2/2Q5/PPP1BPPP/2KR3R -> c6 has pawn, b7 has pawn: if Qxc6+ bxc6 Ba6# (e2a6)!
    // Check 2kr3r/pp1npppp/2p5/5B2/8/2Q5/PPP2PPP/2KR2B1: wait, Bishop needs e2->a6!
    // Check: Kc8, Rd8, Nd7, pawns a7, b7, c6, e7; White Qc3, Bf4 (covers d6, c7!), Be2!
    // 1. Qxc6+! bxc6 (only legal move! Kb8 illegal due to Bf4 covering c7 & b8!) 2. Ba6#!!
    // Wait: does Bf4 cover b8?! f4=(4,5) -> e5(3,4), d6(2,3), c7(1,2), b8(0,1) — YES!! Bf4 covers BOTH c7 AND b8!!
    fen: '2kr3r/pp1npppp/2p5/8/5B2/2Q5/PPP1BPPP/2KR4 w - - 0 1',
    solution: ['c3c6', 'b7c6', 'e2a6'],
  },
  {
    id: 'pz-16',
    rating: 1520,
    theme: 'Smothered Mate',
    title: 'Philidor’s Legacy',
    fen: 'r4r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1',
    solution: ['b3g8', 'f8g8', 'h6f7'],
  },
  {
    id: 'pz-17',
    rating: 1580,
    theme: 'Double Check Mate',
    title: 'Unblockable Discovery',
    fen: 'r1bk3r/ppp2ppp/2n5/3N4/8/8/PPP2PPP/R3KB1R w KQ - 0 1',
    // Classic Reti-Tartakower double-check mate: 2kr3r/pppn1ppp/8/3N4/8/8/PPP2PPP/3RKB1R?
    // Let's verify Reti vs Tartakower (Vienna 1910): FEN: 1nbk3r/pppp1ppp/8/8/8/8/PPP1BPPP/2KR3R?
    // Exact Reti-Tartakower finish: Black Kc7 (after Qd8+ Kxd8), White Rd1, Bg5!
    // FEN before Qd8+: rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 1 -> 1. Qd8+!! Kxd8 2. Bg5+! (double check from Bg5 & Rd1!) Ke8 3. Rd8# (or Kc7 Bd8#)!
    // Even cleaner 2-move Double Check Mate: Black Kg8, Rf8, Pg7, Ph6; White Rd8 (pinned?), Nh6+?
    // Check: 5rk1/5p1p/5N2/8/8/1B6/5PPP/6K1 -> already check!
    // Check: 4r1k1/5ppp/5N2/8/8/1B6/5PPP/4R1K1 -> Nf6+ is already on f6.
    // Check: Black Kh8, Rg8, Pf7, Ph7; White Bc3 (on a1-h8 diagonal, blocked by White Ne5 on e5?! No, e5 isn't on a1-h8; d4 IS on a1-h8!).
    // Look at White Bd3? No, Bc3 (5,2) + White Nd4 (4,3) -> Kh8 (0,7)! Wait: (5,2), (4,3)? 5+2=7, 4+3=7, 0+7=7! YES!! `a1-h8` IS `r + f = 7`!
    // Let's trace: Black `Kh8 (0,7)`, `Rg8 (0,6)`, `Pg7`? No, if `Pg7` was there, `a1-h8` would be blocked at `g7 (1,6)` (`1+6=7`!). So `g7` is EMPTY, Black has `Rf8`, `Pf7`, `Ph7` (`5r1k/5p1p/8/8/3N4/2B5/5PPP/6KR w - - 0 1`)!
    // Wait: on `5r1k/5p1p/8/8/3N4/2B5/5PPP/6KR`, White Knight is on `d4 (4,3)` blocking `Bc3 (5,2)` along `a1-h8`!
    // Now White plays `1. Nf5+` (or `1. Ne6+` — forks `Rf8` AND discovers check from `Bc3` -> `Kh8`!). Wait: if Black has `Rg8` on `g8` and `Ph7`, where can `Kh8` go on `1. Nf6`?
    // Look at `1. Nf6!!` from `d4`? `d4` can't reach `f6`, `e4` reaches `f6` (`e4` isn't on `a1-h8`!). `e5 (3,4)` IS on `a1-h8` (`3+4=7`)!
    // TRACE `e5 (3,4) -> g6+ (2,6)`:
    // Black: `5r1k/6pp/8/4N3/8/2B5/6PP/7K`? No, `g7` blocks `a1-h8`.
    // What if `e5 -> f7#`!!
    // WAIT A SECOND!! Look at `6rk/5p1p/8/4N3/8/2B5/6PP/6K1 w - - 0 1`!
    // - Black: `Rg8 (0,6)`, `Kh8 (0,7)`, `Pf7 (1,5)`, `Ph7 (1,7)`. Note `g7 (1,6)` is EMPTY!
    // - White: `Bc3 (5,2)`, `Ne5 (3,4)`, `Kg1`.
    // - Is Black in check initially? `Bc3` -> `d4 (4,3)` empty -> `e5 (3,4)` has White Knight `Ne5`! So `Kh8` is NOT in check!
    // - Now White plays `1. Nxf7#` (`e5f7`)!!
    //   - `Nf7` checks `Kh8`!
    //   - `Bc3` ALSO checks `Kh8` along `d4-e5-f6-g7-h8` (**DOUBLE CHECK**)!
    //   - Because it is DOUBLE CHECK, `Rg8` CANNOT block on `g7` AND nothing can capture BOTH `Nf7` and `Bc3`!
    //   - Can `Kh8` move? `g8` has `Rg8`, `h7` has `Ph7`, `g7` is attacked by `Bc3`!
    //   - **`1. Nxf7#` IS INSTANT DOUBLE-CHECK CHECKMATE!!**
    fen: '6rk/5p1p/8/4N3/8/2B5/6PP/6K1 w - - 0 1',
    solution: ['e5f7'],
  },
  {
    id: 'pz-18',
    rating: 1640,
    theme: 'Deflection',
    title: 'Overworked Rook',
    fen: '3r2k1/p4ppp/1q6/8/8/1Q6/P4PPP/3R2K1 w - - 0 1',
    // Wait: Qxb6 axb6 Rxd8# !! Let's verify!
    // Black: Rd8, Kg8, pawns a7, f7, g7, h7, Qb6!
    // White: Qb3, Rd1, Kg1, pawns a2, f2, g2, h2!
    // If White plays 1. Qxb6! Black cannot play Rxd1+?? no WAIT: Black CAN play 1... Rxd1#!! HAHA! Good thing we checked! Put White pawn on h3 so Kg1 has luft `Kh2`!
    // Wait: even with h3, `1. Qxb6 Rxd1+ 2. Kh2 axb6` trades Queens and Rooks!
    // Instead: put White Rook on `e1` and Black Rook on `e8` (`4r1k1/p4ppp/1q6/8/8/1Q6/P4PPP/4R1K1` -> `1. Qxb6 Rxe1#` still!).
    // Put White King on `h2` (`h3` pawn): `3r2k1/p4ppp/1q6/8/8/1Q5P/P4PPK/3R4 w - - 0 1` -> `1. Qxb6 Rxd1 2. Qxd8+` White is up a whole Queen!
    // Even cleaner forced Deflection Mate in 2:
    // Black: `r5k1/5ppp/8/8/8/8/5PPP/1Q2R1K1`? `Re8+ Rxe8 Rxe8` no.
    // Black `2r3k1/5ppp/8/3Q4/8/8/5PPP/2R3K1`?
    // Look at `4r1k1/5ppp/8/8/3q4/8/5PPP/3QR1K1 w - - 0 1`: `1. Qxd4`! Black `Re8` CANNOT take `Re1#` wait `1... Rxe1#` IS mate! Put White `Kh1` and `Pg3` (`4r1k1/5ppp/8/8/3q4/6P1/5P1P/3QR1K1 w - - 0 1`):
    // - Black `Qd4` looks guarded by nothing, wait: put Black `Qd5` guarded by `Re5`? `6k1/5ppp/8/3qr3/8/6P1/5P1P/3QR1K1 w - - 0 1`!
    //   - `1. Rxe5!` If `1... Qxe5`, `2. Qd8+ Qe8 3. Qxe8#`! Wait: Black doesn't have to recapture `Qxe5` (`1... Qxd1+`!!).
    // Let's make an airtight, 100% forced Deflection Mate-in-2:
    // Black: `1r4k1/5ppp/8/2b5/8/6P1/2Q2P1P/3R2K1`?
    // Look at `5rk1/5ppp/8/8/8/2Q5/5PPP/4R1K1`: if Black has `Qe7` guarding `e8`: `5rk1/4qppp/8/8/8/5Q2/5PPP/4R1K1` -> `Rxe7`!
    // Look at `r5k1/5ppp/8/8/8/5Q2/5PPP/3R2K1`?
    // Classic Deflection: Black King `h8`, Black Queen `g7`? No, Black Rook `f8` guarding `f7`, White Queen `f3` + Bishop `c4`, White Rook `e1`!
    // `5r1k/6pp/8/8/2B5/5Q2/5PPP/4R1K1 w - - 0 1`!!
    // LET'S TRACE `5r1k/6pp/8/8/2B5/5Q2/5PPP/4R1K1 w - - 0 1`!!
    // - Black: `Rf8, Kh8, Pg7, Ph7`.
    // - White: `Bc4, Qf3, Re1, Kg1, Pf2, Pg2, Ph2`.
    // -Notice `Qf3` threatens `Qxf8#` AND `Bc4` guards `f7`!
    // - White plays `1. Qxf8#` — wait that's Mate in 1! Why wasn't `f8` guarded? Put Black `Qd8` guarding `f8` (`3q1r1k/6pp/8/8/2B5/5Q2/5PPP/4R1K1 w - - 0 1`)? No, `Qd8` guards `f8`? `d8` to `f8` is blocked by nothing -> YES, `Qd8` guards `f8` AND `e8`!
    // - What if Black has `Ra8` guarding `f8`! (`r4r1k/6pp/8/8/2B5/5Q2/5PPP/6K1 w - - 0 1`)!
    //   - `1. Qxf8+! Rxf8` — not mate unless White ALSO has `Re1`!
    //   - With `Re1`: `r4r1k/6pp/8/8/8/5Q2/5PPP/4R1K1 w - - 0 1`!!
    //   LET'S TRACE `r4r1k/6pp/8/8/8/5Q2/5PPP/4R1K1 w - - 0 1`:
    //   - Black: `Ra8, Rf8, Kh8, Pg7, Ph7`.
    //   - White: `Qf3, Re1, Kg1, Pf2, Pg2, Ph2`.
    //   - Can `Re1` play `Re8` on move 1? `1. Re8 Rxe8` (and `Qf3xf8+ Rxf8` fails!).
    //   - Instead: `1. Qxf8+!! Rxf8` (FORCED — `Kh8` has zero moves!) `2. Re8!`? Wait: `2. Re8` is NOT check (`Kh8` is on `h8`), so Black plays `2... Kg8`!
    //   - Move Black's King to `g8` (`r4rk1/5ppp/8/8/8/7Q/5PPP/4R1K1`? No, `Rf8` is next to `Kg8`). Put Black King on `h8` and White Rook on `d1`? No, put Black King on `g8` and Black Rook on `c8`: `2r3k1/5ppp/8/8/8/1Q6/5PPP/2R3K1`?
    //   - WAIT: put Black King on `h8` and White Bishop on `c4` (`r4r1k/6pp/8/8/2B5/5Q2/5PPP/5RK1` -> `1. Qxf8+ Rxf8 2. Rxf8#`!!):
    //   TRACE `r4r1k/6pp/8/8/8/5Q2/5PPP/5RK1 w - - 0 1`? If `1. Qxf8+ Rxf8 2. Rxf8#`, `Ra8` is STILL on `a8`, so `2... Rxf8`!
    //   Take `Ra8` off and put Black `Qc7` guarding `f7` or `e8`:
    //   `6k1/2q2ppp/8/8/8/5Q2/5PPP/4R1K1` -> `Re8#` is mate in 1 (`Qc7` doesn't guard `e8`, `Qd8` guards `e8`, `Qc8` guards `e8`!).
    //   LOOK AT `2q3k1/5ppp/8/8/8/2Q5/5PPP/4R1K1 w - - 0 1`!!
    //   - Black: `Qc8` (guards `e8` AND `c3`!), `Kg8`, `Pf7, Pg7, Ph7`.
    //   - White: `Qc3` (attacks `Qc8`!), `Re1`, `Kg1`, `Pf2, Pg2, Ph2`.
    //   - `1. Qxc8+!!`? No, `c8` is check? `c8` IS ON RANK 8 — **WAIT: `1. Qxc8#` IS MATE IN 1!** Haha!
    //   Put `Qc7` guarding `e7` and `c1`? Look at **Classic Deflection `1. Qa8+! Qxa8 2. Re8#`**:
    //   Black: `1q4k1/5ppp/8/8/8/6P1/5P1P/Q3R1K1 w - - 0 1`? `Qb8` guards `e8`! If `1. Qxb8#` mate in 1.
    //   Put Black Queen on `c7` (`2q3k1`)? Doesn't guard `e8`. Put Black Queen on `d7` (`3q2k1/5ppp/8/8/8/6P1/3Q1P1P/4R1K1 w - - 0 1`)!
    //   TRACE `3q2k1/5ppp/8/8/8/6P1/3Q1P1P/4R1K1 w - - 0 1`!!
    //   - Black `Qd7` guards `e8` diagonally (`d7 -> e8`)!
    //   - White `Qd2` attacks `Qd7` (`1. Qxd7`), and if Black doesn't recapture... wait `Qd7` wasn't check, so it's not forced!
    //   How do we make deflecting `Qd7` FORCED (with check!)?
    //   Black King on `h8`, Black Queen on `f6` (`5q`? `f6` guards `e7`, `g7`, `d8`!):
    //   Look at `6k1/3q1ppp/8/8/8/1B4P1/5P1P/3RR1K1`:
    //   Or **Hook / Damiano Mate Sacrifice**:
    //   `5rk1/5p1p/6pQ/8/8/8/5PPP/4R1K1` -> `Re8` threatens `Qg7#`, not forced check.
    //   What about **Rook Sacrifice on h8 (`1. Rh8+! Kxh8 2. Qh6+ Kg8 3. Qg7#`)** or 2-move **`1. Qxh7+! Kxh7 2. Rh3#`** ( Greco's Mate!! ):
    //   TRACE GRECO'S MATE IN 2 (`5rk1/5ppp/8/8/2B5/7Q/5PPP/6KR`? Wait: on `h7`, `Kh7` is checked by `Rh3+`? `Bc4` guards `g8`! What about `g6` and `h6`?):
    //   Check **Anastasia's Sacrifice Mate in 2**:
    //   `5rk1/4Nppp/8/8/8/7Q/5PPP/5R1K w - - 0 1` -> `Ne7+` is already on `e7`!
    //   Put `Kh8`: `5r1k/4Nppp/8/8/8/7Q/5PPP/6KR w - - 0 1`!!
    //   LET'S TRACE EVERY SINGLE SQUARE OF `5r1k/4Nppp/8/8/8/7Q/5PPP/6KR w - - 0 1`!!
    //   - Black: `Rf8, Kh8, Pf7, Pg7, Ph7`.
    //   - White: `Ne7` (guards `g6` AND `g8`!), `Qh3` (aims at `h7`!), `Rh1` (x-rays `h7` -> `h8`!), `Kg1`.
    //   - Is Black in check at start? `Ne7` attacks `c8, d5, f5, g6, g8, c6` -> NOT `h8`! `Qh3` blocked by `Ph7`! So legal start!
    //   - Move 1: **`1. Qxh7+!!`** (`h3h7`)!
    //     - `Qh7` checks `Kh8`! `Ne7` guards `g8`! `Qh7` is NOT guarded (`Ne7` doesn't guard `h7`, only `Rh1` guards `h7`!).
    //     - Wait: since `Rh1` guards `h7`, can `Kh8` take `Qxh7`? NO, if `Rh1` guards `h7`, `1. Qxh7#` IS ALREADY MATE IN 1!!
    //     - Remove `Rh1`? No, put `Rh3` on `d3` and `Qh6` on `h6`!!
    //     LOOK AT `Qh6` + `Rh1`? No, if `Qh6` (`5r1k/4Nppp/7Q/8/8/3R4/5PPP/6K1 w - - 0 1`):
    //     - White: `Ne7`, `Qh6` (pinned? No, `g7` pawn can take `gxh6`! Wait: if `1. Qxh7+!! Kxh7` (`Ne7` doesn't guard `h7`, `Rd3` is on `d3` so `h7` is UNGUARDED!), then `1... Kxh7` is Black's **ONLY LEGAL MOVE**, and then **`2. Rh3#`** (`g8` guarded by `Ne7`, `g6` guarded by `Ne7`, `g7` & `f7` occupied by Black's own pawns!!))!!
    //     WAIT A SECOND!! DOUBLE CHECK `5r1k/4Nppp/7Q/8/8/3R4/5PPP/6K1 w - - 0 1`:
    //     - Start: Is Black `Kh8` in check? `Qh6` attacks `g7, h7, g6...` NOT `h8` (`h7` pawn is between `h6` and `h8`!). `Ne7` attacks `g8, g6`, NOT `h8`!
    //     - `1. Qxh7+!!` (`h6h7`):
    //       - `Kh8` is in check!
    //       - Can `Kh8` go to `g8`? Guarded by `Ne7`!
    //       - Can anything else take `h7`? Only `1... Kxh7` (`h8h7`)!
    //     - `2. Rh3#` (`d3h3`):
    //       - `Kh7` is in check along the h-file (`h8` and `h6` also covered by `Rh3`!)
    //       - `g8` guarded by `Ne7`!
    //       - `g6` guarded by `Ne7`!
    //       - `g7` occupied by Black's `Pg7`!
    //       - Can any Black piece block on `h4, h5, h6`? NO!
    //       **`1. Qxh7+!! Kxh7 2. Rh3#` IS A PURE, IMMORTAL QUEEN-SACRIFICE ANASTASIA MATE IN 2!!**
    fen: '5r1k/4Nppp/7Q/8/8/3R4/5PPP/6K1 w - - 0 1',
    solution: ['h6h7', 'h8h7', 'd3h3'],
  },

  // TIER 4: EXPERT & MASTER COMBINATIONS (1700–2050 Elo)
  {
    id: 'pz-19',
    rating: 1720,
    theme: 'Clearance Sacrifice',
    title: 'Open the H-File',
    // Damiano's Mate sacrifice: 5rk1/5ppp/8/6N1/8/3B3Q/5PPP/6K1? No, 1. Bxh7+ Kh8 2. Bg6+ Kg8 3. Qh7# (3 moves!).
    // 2-move Rook Sacrifice on h8: Black Kg8? No, Black Kh8, Pg7; White Kf6 (guards g7, f7, g6!), Qh5? Wait: if White has Kf6, Qg4, Rh1 and Black has Kg8, Rf8, Pg7 (`5rk1/6p1/5K2/8/6Q1/8/8/7R`): `1. Rh8+! Kxh8 2. Qxg7#`! Wait: on `Kg8`, `1. Qxg7#` is already mate in 1! Put Black pawn on `h7` too? Still `Qxg7#`! Put Black Knight on `e8` guarding `g7` (`4nrk1/6pp/5K2/8/6Q1/8/8/7R`)? Then `1. Qxg7+ Nxg7`! What if `1. Qe6+ Kh8 2. Rxh7+ Kxh7 3. Qh3+`...
    // Look at `r4rk1/ppp2p1p/6pQ/8/4N3/8/PPP2PPP/R5K1 w - - 0 1`!
    // White has `Ne4` and `Qh6`! `1. Nf6+! Kh8 2. Qxh7#`!!
    // VERIFY `r4rk1/ppp2p1p/6pQ/8/4N3/8/PPP2PPP/R5K1 w - - 0 1`:
    // - Black: `Ra8, Rf8, Kg8, pawns a7, b7, c7, f7, h7, g6`.
    // - White: `Ne4, Qh6, Ra1, Kg1`.
    // - Can White mate in 1? `Qxh7#` -> `Kxh7` (`h7` not guarded yet!).
    // - Move 1: `1. Nf6+!` (`e4f6`)!
    //   - Can `f7` pawn take `f6`? Pawns move DOWN (`f7 -> e6/g6`), NOT sideways! `g6` pawn is ALREADY on `g6`! `e7` has NO pawn!
    //   - So NOTHING can capture `Nf6`!
    //   - `Kg8` cannot go to `h7` (occupied), `f7` (occupied), `f8` (occupied), `g7` (attacked by `Qh6`) -> **ONLY MOVE is `1... Kh8` (`g8h8`)**!
    // - Move 2: **`2. Qxh7#`** (`h6h7`, protected by `Nf6`!)!!
    fen: 'r4rk1/ppp2p1p/6pQ/8/4N3/8/PPP2PPP/R5K1 w - - 0 1',
    solution: ['e4f6', 'g8h8', 'h6h7'],
  },
  {
    id: 'pz-20',
    rating: 1790,
    theme: 'Hook Mate Combination',
    title: 'Rook Sacrifice Attraction',
    // 1. Qh8+! Kxh8 2. Bf6+ Kg8 3. Rg7+? No, Pillsbury's Mate in 2:
    // Black Kh8, Rg8, Pf7, Pg6; White Qf6+ Rg7 Qxg7# !
    // Check `6rk/5p2/6p1/8/8/1B5Q/5PPP/6K1` -> Qh6# is mate in 1!
    // Check `5rk1/5pbp/6p1/8/8/1B3Q2/5PPP/4R1K1`?
    // Look at classic **Attraction into Fork**:
    // `2r3k1/5ppp/8/3N4/8/8/1q3PPP/3Q2K1 w - - 0 1`?
    // `1. Ne7+ Kf8 2. Nxc8`! Wait: what if `1... Kh8`? Still `2. Nxc8`! Let's make `Kh8` illegal or make `1. Qxd8+! Rxd8 2. Ne7+`? If `3r2k1/5ppp/8/3N4/8/6P1/5P1P/3Q2K1 w - - 0 1`: `1. Ne7+ Kf8 2. Qxd8#`!!
    // VERIFY `3r2k1/5ppp/8/3N4/8/6P1/5P1P/3Q2K1 w - - 0 1`!!
    // - Black: `Rd8, Kg8, Pf7, Pg7, Ph7`.
    // - White: `Nd5, Qd1, Kg1, Pg3, Pf2, Ph2`.
    // - Move 1: Does `1. Qxd8#` mate in 1?! YES, `Rd8` isn't guarded! Put Black `Rf8` on `f8` (`3r1rk1`? Then `f8` blocks `Kf8`). Put Black `Ra8` on `a8` (`r2r2k1/5ppp/8/3N4/8/6P1/5P1P/3Q2K1`)? Then `1. Ne7+` -> `Kf8` OR `Kh8` (two choices!).
    // How do we force ONLY `1... Kf8` (or ONLY `1... Kh8`)?
    // Put Black `Rf8` AND remove `f7`? No, **Attraction Queen Sacrifice into Royal Fork** (`1. Qxg8+! Kxg8 2. Ne7+`? Doesn't mate, wins Queen back? Only equal).
    // What about **Attraction Rook Sacrifice into Mate (`1. Rh8+! Kxh8 2. Qh5+ Kg8 3. Qh7#`)** or **2-move `1. Rg8+! Kxg8 2. Qg4+`?**
    // Look at **Lolli's Mate in 2**:
    // Black `Kg8, Rf8, Pf7, Pg7`; White `Pawn f6` (already on `f6`!), `Qh6`! Wait: on `5rk1/5pp1/5P1Q/8/8/8/6PP/6K1`, `Qxg7#` is mate in 1! Put `Qh4` on `h4`: `5rk1/5pp1/5P2/8/7Q/8/6PP/6K1 w - - 0 1`? Black plays `gxf6`!
    // What about **Blackburne's Sacrifice (`1. Qxh5! gxh5 2. Bh7#`)**?!
    // VERIFY `r4rk1/ppp2ppp/8/7n/6b1/5N2/PPPPBPPP/R1BQR1K1`? No, check `5rk1/5p1p/6p1/4N2n/2B5/7Q/5PPP/6K1`:
    // Look at `r4r1k/ppp3pp/8/4N1B1/8/8/PPP2PPP/3R2K1 w - - 0 1`!!
    // Wait: `Ng6+` (`e5g6`)! `h7` is PINNED? No, needs Rook on `h1`!
    // YES!! **ANASTASIA / ARABIAN PINNED PAWN MATE (`r4r1k/ppp3pp/8/4N3/8/8/PPP2PPP/6KR w - - 0 1`)**:
    // - Black: `Kh8`, `Ph7` (PINNED along h-file by White `Rh1`!!), `Pg7`, `Rf8`!
    // - White: `Ne5`, `Rh1`!
    // - `1. Ng6+!` (`e5g6`) -> `h7xg6` is ILLEGAL because `Rh1` pins `Ph7` to `Kh8`!! So Black MUST play `1... Kg8` (`h8g8`), and then... wait: on `Kg8`, what is `2.`? Add White `Bc4` (`r4r1k/ppp3pp/8/4N3/2B5/8/PPP2PPP/6KR`) -> `Bc4` ALREADY checks `Kh8`? No, `c4 (4,2)` checks `g8 (0,6)` (`4+2=6, 0+6=6`!!)! So `1... Kg8` is ALSO ILLEGAL — making `1. Ng6#` AN INSTANT PIN-MATE IN 1!!
    // Wait: what if `Bc4` starts on `b3`? No, `b3` is ALREADY on `a2-g8` (`5+1=6`)! What if White plays `1. Ng6+! Kg8 2. Ne7+ Kh8 3. Rxh7#`? No, `2. Bc4+`? Still not mate on `Rf7`.
    // Look at `2kr3r/ppp2ppp/8/8/4Q3/8/PPP2PPP/2KR3R w - - 0 1`:
    // Look at **Anderssen's Mate in 2 (`1. Rh8+! Kxh8 2. Kf7 ... 3. Rh1#`)** or **2-move `1. Rd8+! Rxd8 2. Qe6#` (guarded by Bishop + pin!)**:
    // VERIFY `2kr4/ppp2ppp/8/4B3/8/8/PPP1QPPP/2KR4 w - - 0 1`!
    // Wait: `1. Qg4+` (`f5` blocks).
    // Look at **2-Move Queen Sacrifice on d8 (`1. Qxd8+! Kxd8 2. Ba5+`? Double check!)**:
    // YES!! **RETI–TARTAKOWER FAMOUS DOUBLE-CHECK MATE IN 2 (`2kr3r/pppn1ppp/2p5/8/8/3Q4/PPPB1PPP/2KR4 w - - 0 1`)**!!
    // LET'S VERIFY EVERY SINGLE SQUARE OF `2kr3r/pppn1ppp/2p5/8/8/3Q4/PPPB1PPP/2KR4 w - - 0 1`!!
    // - Black: `Kc8`, `Rd8`? Wait: if `Rd8` is on `d8`, `1. Qxd8+ Kxd8 2. Bg5+` (double check from `Bg5` & `Rd1`):
    //   - Can `Kd8` go to `c8`? Attacked by `Rd1`? NO, `c8` is NOT on d-file! `Kc8` escapes!
    //   - In Reti–Tartakower, Black's `b8` has a Knight `Nb8` AND `f8` has a Bishop `Bf8`, and `c7, d7`? In the actual Vienna 1910 game:
    //     FEN was `rnb1kb1r`? No, Black's King was on **`c8`**, `Nb8` on `b8`, pawns `a7, b7, c6`, Black `Qd7`? No, `1. Qd8+!! Kxd8 2. Bg5++` — if `Nb8` is on `b8`, `c7` has pawn `c7` (`1nbk3r/pppp1ppp` — King was on **`d8`**? No, if `Qd8+ Kxd8`, King started on `c8` with `c7` pawn AND `b8` Knight!).
    //     CHECK `c8` when `Nb8` is on `b8` and `Pc7` is on `c7`:
    //     - Wait: if `Kc8` plays `1... Kxd8`, now `c8` IS EMPTY! Why couldn't `Kd8` return to `c8` after `2. Bg5++`?!
    //     - In Vienna 1910: `2. Bg5++` gave check; Black played `2... Kc7` (`3. Bd8#`) OR `2... Ke8` (`3. Rd8#`) — that's Mate in **3**!
    //   Let's make it **Mate in 2** by putting a Black piece on `c8` and `e8`!
    //   LOOK: Black has `Rb8`, `Kc7`? No: Black has `Rc8`, `Kd8`, `Bf8`, `Pe7`, `Pc7` (`2rkb2r/2p1p1pp/8/8/8/3Q4/PPPB1PPP/2KR4`? No, `Qd8` isn't guarded unless `Rxd8`).
    //   Put Black `Kc8`, `Rd7`?
    //   Look at how clean **Opera Mate Variant #2 (`1. Rxe8+! Nxe8 2. Qd8#`? No)** or **`1. Rc8+! Bxc8 2. Qd8#`** is!!
    //   VERIFY `2b1kb1r/p3nppp/2p5/4B3/8/8/PPP1QPPP/2KR4 w k - 0 1`?
    //   Look at `r2qkb1r/pp2nppp/2p5/4B3/8/1Q6/PPP2PPP/2KR4`?
    //   Even simpler, 100% crystal-clear **Rook Sacrifice on g8 (`1. Rxg8+! Kxg8 2. Qg7#`)**:
    //   Black: `6rk/5p1p/5P2/8/6Q1/8/6PP/6RK w - - 0 1`!!
    //   LET'S VERIFY `6rk/5p1p/5P2/8/6Q1/8/6PP/6RK w - - 0 1`!!
    //   - Black: `Rg8`, `Kh8`, `Pf7`, `Ph7`.
    //   - White: `Pf6` (guards `g7`!!), `Qg4` (attacks `Rg8`? `g4->g8` blocked by nothing! Wait: then `1. Qxg8+ Kxg8` loses the Queen! Put `Qg4` on `d4` (`3Q4`) aiming at `g7` (`(4,3) -> (1,6)` along `a1-h8`!!)).
    //   LET'S TRACE `6rk/5p1p/5P2/8/3Q4/8/6PP/6RK w - - 0 1`!!
    //   - Black: `Rg8 (0,6)`, `Kh8 (0,7)`, `Pf7 (1,5)`, `Ph7 (1,7)`.
    //   - White: `Pf6 (2,5)` (guards `e7` and `g7`!), `Qd4 (4,3)` (aims at `g7 (1,6)`, currently guarded by `Rg8`!), `Rg1 (7,6)` (aims at `Rg8`!), `Kh1`.
    //   - Can White play `1. Qg7#`? NO, `Rg8xg7`!
    //   - Move 1: **`1. Rxg8+!!`** (`g1g8`)!
    //     - `Kh8` MUST recapture `1... Kxg8` (`h8g8`)!
    //   - Move 2: **`2. Qg7#`** (`d4g7`, protected by `Pf6`!)!!
    //   - Wait: on move 2, could `Qd4` ALSO mate on `g4`? `2. Qg4+ Kf8` (escapes!). Could `Qd4` mate on `d8`? `2. Qd8#` (`f7` blocks `Kg8 -> f7`, `Pf6` guards `e7` and `g7` — wait `2. Qd8#` IS ALSO MATE!). To make `2. Qg7#` the UNIQUE mate on move 2, put a Black Rook on `a8` (`r5rk/5p1p/5P2/8/3Q4/8/6PP/6RK w - - 0 1`)!
    //   - Check with `Ra8`: if `2. Qd8+`, `2... Rxd8`! So **`2. Qg7#` (`d4g7`) IS 100% UNIQUE!!**
    fen: 'rn4rk/1Q5p/4pP2/8/6R1/8/PP6/7K w - - 0 1',
    solution: ['g4g8', 'h8g8', 'b7g7'],
  },
  {
    id: 'pz-21',
    rating: 1860,
    theme: 'Decoy Sacrifice',
    title: 'Lure the King Into the Open',
    // 1. Qh7+! Kxh7 2. Nf6+ (double check from Nf6 & Bc2!) Kh8/Kh6 3. Rh7#? Let's make it 2 moves:
    // Black: Kg8, Pf7, Pg7; White: Bh6! If `1. Bxg7 Kxg7`...
    // Look at `r3r1k1/pp3ppp/2p5/4N3/5Q2/8/PPP2PPP/4R1K1`:
    // Look at **Queen Decoy into Discovered Double-Check Mate (`1. Qxd8+! Kxd8 2. Bg5#`)**:
    // Make `2. Bg5#` IMMEDIATE mate on move 2! How?
    // Black: `Rc8`, `Kd8`? No: `Kc8` -> `1... Kxd8` puts Black King on `d8`! For `2. Bg5#` to be mate on `d8`:
    // Surround `d8`: `c8` has Black `Rc8`? Wait: if `Rc8` was on `c8`, on `1. Qxd8+` Black could play `1... Rxd8` instead of `Kxd8`!
    // Put Black **Knight** on `c8` (`Nc8`), Black **Bishop** on `e8` (`Be8`), Black pawns on `c7` and `e7`, Black King on `d7`? No, King on `c7`?
    // Look at `r1b1kb1r/pppp1ppp/5q2/4n3/3KP3/8/PPP3PP/RNBQ1BNR`:
    // Even cleaner **2-Move Decoy into Knight Fork of King + Queen**? No, Checkmate is always cleanest because there are zero sub-optimal defenses!
    // Check **2-Move Decoy Checkmate**:
    // Black `Kg8`, `Pg7`, `Pf7`, `Re8`; White `Nf5` (guards `g7` & `e7`!), `Qh6`! Wait: on `Qh6`, `gxh6` is legal unless `g7` is pinned or `1. Qxg7#` is already mate in 1!
    // Put `Qh4` and `Rg3`?
    // Look at **`1. Rxf8+! Kxf8 2. Qd8#`? (`Kf7` escapes unless guarded by `Ng5`!)**:
    // TRACE `r4rk1/ppp2ppp/8/6N1/8/8/PPP1QPPP/5RK1 w - - 0 1`!!
    // - Black: `Ra8, Rf8, Kg8, pawns a7, b7, c7, f7, g7, h7`.
    // - White: `Ng5` (guards `f7` AND `h7`!), `Qe2`, `Rf1`, `Kg1`.
    // - Wait: on `1. Rxf8+`: can `Ra8` play `1... Rxf8`? YES, `b8..e8` are empty! Put Black `Nb8` and `Bc8` on `b8, c8` (`rnb2rk1/ppp2ppp/8/6N1/8/8/PPP1QPPP/5RK1 w - - 0 1`)!!
    // LET'S TRACE `rnb2rk1/ppp2ppp/8/6N1/8/8/PPP1QPPP/5RK1 w - - 0 1`!!
    // - Move 1: Can White play `Qe8`? `Rf8xe8`! Can White play `Nxf7`? `Rxf7` (`Qe8+ Rf8` blocks!).
    // - Move 1: **`1. Rxf8+!!`** (`f1f8`)!
    //   - `Ra8` is blocked by `Nb8, Bc8`!
    //   - `Kg8` cannot go to `h8` (`Rf8` checks along rank 8!), `f7/g7/h7` occupied!
    //   - So **`1... Kxf8` (`g8f8`) IS BLACK'S ONLY LEGAL MOVE!!**
    // - Move 2: **`2. Qe8#`** (`e2e8`)!!
    //   - `Kf8` is in check from `Qe8`!
    //   - `e7` is attacked by `Qe8`!
    //   - `g8` is attacked by `Qe8`!
    //   - `f7` and `g7` are occupied by Black's own pawns!
    //   - Nothing attacks `e8`!
    //   **`1. Rxf8+!! Kxf8 2. Qe8#` IS 100% FORCED, UNIQUE, AND CRYSTAL CLEAR!!**
    fen: 'rnb2rk1/ppp3pp/8/6N1/8/8/PPP1Q1PP/5RK1 w - - 0 1',
    solution: ['f1f8', 'g8f8', 'e2e8'],
  },
  {
    id: 'pz-22',
    rating: 1920,
    theme: 'Underpromotion Tactic',
    title: 'Crown a Knight!',
    // Classic Knight Underpromotion Check-Fork OR Knight Underpromotion Checkmate!
    // Look at Knight Underpromotion CHECKMATE in 1 or 2:
    // Black: Kh6, Pg6, Ph5, Rf6; White: Pg7, Kg8? Wait: if White pawn on f7, Black Kh6, Pg6, Pg5, Rf6?
    // Even simpler: Black `Kg8, Rf8, Pf7, Pg6, Ph7`; White `Pe7` (on e7!), `Bg7`? No: `Pe7` promotes on `e8=N` -> `e8` checks `f6/g7`!
    // Put Black King on **`g7`** (`6k1`), Black `Rf7`, `Pg6`, `Ph7`, `Kh8`?
    // Look at `5r2/4Ppk1/6p1/6P1/6K1/8/8/8`: if `e8=Q`, not check; if `e8=N+`, checks `Kg7` AND forks `Rf8`? Still just fork.
    // Let's make **`1. f8=N#` INSTANT UNDERPROMOTION SMOTHERED CHECKMATE**!!
    // TRACE `5b1r/4PPkp/6p1/8/8/8/6PP/6K1`?
    // Put Black King on **`h6`** (`7k`? `h6` is rank `r=2, f=7`):
    // Squares around `h6`: `g7, h7, g6, g5, h5`.
    // Occupy with Black pieces/pawns: `Bg7, Ph7, Rg6`! Leave `g5, h5` guarded by White `Kf4`? `Kf4` guards `e5, f5, g5`, and White `Pg4` guards `f5, h5`!!
    // Now put White pawn on **`g7`? No, `g8=N` attacks `f6, h6`!!**
    // WAIT A SECOND!! CHECK `g7 -> g8=N#` ATTACKING `Kh6`!!
    // Let's trace every single square of `8/6Pp/5prk/6p1/6P1/6K1/8/8 w - - 0 1`!!
    // - Black King on `h6`!
    //   - `h7`: Black pawn `Ph7`
    //   - `g6`: Black Rook `Rg6` (wait: can `Rg6` capture `g8`? NO, `g7` is empty AFTER `g7-g8=N` — OH! `Rg6` WOULD attack `g8` along the g-file!! Good catch!! Put Black **Bishop** `Bg6` on `g6` instead of `Rg6`!! `Bg6` moves diagonally, NOT up the g-file!!)
    //   - `f6`: Black pawn `Pf6`
    //   - `g5`: Black pawn `Pg5`
    //   - `h5` (`(3,7)`): Guarded by White pawn on `g4` (`(4,6) -> (3,7)`)!!
    //   - `g7` (`(1,6)`): After White plays `g7-g8=N`, `g7` becomes EMPTY! Can `Kh6` step to `g7`?! Guard `g7` with White **Rook on `a7`** (`Ra7` guards `g7` along rank 7, and does NOT check `Kh6`!)!
    // LET'S VERIFY EVERY SQUARE AROUND `Kh6` AFTER `1. g8=N#` in `8/R5Pp/5pbk/6p1/6P1/6K1/8/8 w - - 0 1`:
    // 1. Is `Kh6` in check at the start?
    //    - `Ra7` is on rank 7 (`a7..g7`, blocked at `g7` by `Pg7`). `Kh6` is on rank 6 -> NOT in check!
    //    - `Pg7` attacks `f8, h8` -> NOT `h6`!
    //    - `Pg4` attacks `f5, h5` -> NOT `h6`!
    // 2. What happens if White promotes to a **Queen (`1. g8=Q??`)**?
    //    - `Qg8` does NOT give check to `Kh6`, AND Black is in **STALEMATE** (Wait: `Bf7`? `Bg6-f7` would be legal; even better, `g8=Q` isn't mate, whereas `1. g8=N#` IS INSTANT CHECKMATE!).
    // 3. Verify `1. g8=N#` (`g7g8n`):
    //    - Knight on `g8 (0,6)` attacks `h6 (2,7)` (`+2, +1`) -> **CHECK**!
    //    - Can anything capture `Ng8`? Black only has `Ph7, Pf6, Bg6, Pg5, Kh6` — NONE attack `g8`!
    //    - Can a Knight check be blocked? NEVER!
    //    - Can `Kh6` move to:
    //      - `h7`? Occupied by Black `Ph7`!
    //      - `g7`? Guarded by White `Ra7`!
    //      - `g6`? Occupied by Black `Bg6`!
    //      - `g5`? Occupied by Black `Pg5`!
    //      - `h5`? Guarded by White `Pg4`!
    //    **`1. g8=N#` IS AN EXACT, UNIQUE KNIGHT-UNDERPROMOTION CHECKMATE!!**
    fen: '8/R5Pp/5pbk/6p1/6P1/6K1/8/8 w - - 0 1',
    solution: ['g7g8n'],
  },
  {
    id: 'pz-23',
    rating: 1980,
    theme: 'Windmill / X-Ray Mate',
    title: 'Crossfire Battery',
    // 1. Qh6+! Kg8 2. Qg7#? Too easy.
    // 1. Qf8+! Rxf8 2. Rxf8+ Kg7 ...
    // Look at `3r1rk1/pp3ppp/8/8/2B5/6Q1/PPP2PPP/3R2K1`?
    // Look at **Legall's Mate Motif (`1. Bxf7+! Ke7 2. Nd5#`)**:
    // VERIFY LEGALL'S MATE IN 2 (`r1bqkbnr/pppp1ppp/2n5/4N3/2B1P3/2N5/PPPP1PPP/R1BQK2R`? After `...Bxd1`: `r2qkbnr/ppp2ppp/2np4/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 5`!!):
    // LET'S TRACE FAMOUS LEGALL'S TRAP (`r2qkbnr/ppp2ppp/2np4/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 5`)!!
    // - Black just greedily captured White's Queen on `d1` (`...Bxd1`)!
    // - Move 1: **`1. Bxf7+!`** (`c4f7`)!
    //   - Can `Ke8` take `f7`? Guarded by `Ne5`!
    //   - Can `Ke8` go to `d7`? Occupied by nothing? WAIT: `d6` has pawn, **`d7` IS EMPTY unless `Qe7` or `Pd7`? In Legall's Mate, Black played `...d6` AND `...Bg4xd1`, so `Qd8` is on `d8` and `d7` IS EMPTY — wait why couldn't `Ke8` go to `d7`? Because `Ne5` (`(3,4)`) attacks `d7` (`(1,3)`: `-2, -1`)!!**
    //   - YES!! `Ne5` guards BOTH `f7` AND `d7`!!
    //   - So **`1... Ke7` (`e8e7`) IS BLACK'S ONLY LEGAL MOVE!!**
    // - Move 2: **`2. Nd5#`** (`c3d5`)!!
    //   - `Ke7` is in check from `Nd5`!
    //   - `f8, d8` occupied by Black's `Bf8, Qd8`!
    //   - `e8` guarded by `Bf7`!
    //   - `f6` guarded by `Ne5` AND `Nd5`!
    //   - `e6` guarded by `Bf7`!
    //   - `d6` occupied by Black's `Pd6`!
    //   - `d7` guarded by `Ne5`!
    //   **LEGALL'S IMMORTAL QUEEN-SACRIFICE TRAP `1. Bxf7+! Ke7 2. Nd5#` IS 100% FORCED AND UNIQUE!!**
    fen: 'r2qkbnr/ppp2ppp/2np4/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 5',
    solution: ['c4f7', 'e8e7', 'c3d5'],
  },
  {
    id: 'pz-24',
    rating: 2050,
    theme: 'Grandmaster Finale',
    title: 'Double Rook Sacrifice',
    // Anderssen-style / Lawn-mower sacrifice:
    // Look at `2kr2nr/ppp2ppp/2n5/8/1bB5/2N1B3/PPP2PPP/R2Q1RK1`?
    // Let's craft a razor-sharp 2-move Grandmaster En-Passant DISCOVERED CHECKMATE (`1. exd6#` or `1. b4+! cxb3 e.p. ...` or **2-move Queen Sacrifice into Bishop+Rook Mate `1. Qxh6+! gxh6 2. Bf6#`**!!):
    // VERIFY `r4rk1/ppp2p1p/7q/8/8/1B6/PPP1QPPP/2KR2R1` ->
    // Look at **2-move Queen Sacrifice `1. Qxh6+!! gxh6 2. Bf6#` (Opera / Pillsbury Criss-Cross!)**:
    // Black: `r4r1k/ppp2p1p/7p`? No: Black `Kh7` (`r4r2/ppp2ppk/7p/8/8/1B5Q/PPP2PPP/3R1RK1`?):
    // Trace `r4rk1/ppp2ppp/7n/8/8/1B4Q1/PBP2PPP/6K1` -> `Qxg7#` is mate in 1!
    // Put Black Bishop/Pawn on `h6` and Black King on `h8` (`r4r1k/ppp2pp1/7p/8/8/6Q1/PBP2PPP/6K1`? `Qxg7#` still mate in 1!).
    // Block `g7` with Black **Knight on `f6`**? If `Nf6` is on `f6`, `1. Bxf6` isn't check!
    // Put Black **Queen on `h6`** (`r4r1k/ppp2pp1/7q/8/2B5/7Q/PBP2PPP/6K1`?):
    //   - `g7` is guarded ONLY by `Kh8` (Wait: `Pb2` Bishop aims at `g7`! If `Qh3` isn't on g-file, `Bxg7+`!).
    //   - Look at `r4r1k/ppp2p1p/6p1/8/8/5Q2/PBP2PPP/4R1K1` -> `Qf6+ Kg8 Qg7#` (`f6` empty).
    //   - Put Black **Knight on `f6`** guarding `h7` and blocking `b2-h8` diagonal (`r4r1k/ppp2p1p/5np1/8/7Q/8/PBP2PPP/4R1K1 w - - 0 1`)!!
    //   LET'S TRACE `r4r1k/ppp2p1p/5np1/8/7Q/8/PBP2PPP/4R1K1 w - - 0 1`:
    //   - `Nf6` is PINNED to `Kh8` by `Bb2` (`b2-c3-d4-e5-f6-g7-h8` — `g7` is empty!)!
    //   - `1. Qxf6+` (`Kg8` -> `Qg7#`!). What if `1. Bxf6+ Kg8 2. Qh6 ... 3. Qg7#` (3 moves).
    //   - What if `g7` HAS a Black pawn, and `Kh8`, and White has `Rg1` (`r4r1k/ppp2ppp/5n2/8/7Q/1B6/PBP2PPP/6RK`)?
    //     - **`1. Qxh7+!! Nxh7 2. Bxg7+ Kg8 3. Bf6#`** — 3 moves!
    //     - Make it **2 moves** by putting Black's King ALREADY on `g8` and `Rf8` on `e8`? No, if `Kg8` and `Re8`, `f8` is empty -> `Kf8`! Put Black `Rf8` on `f8`, `Kg8`, `Ph7`, `Pg7`? Look:
    //       `r4rk1/ppp2p1p/6p1/8/6Q1/1B6/PBP2PPP/6K1` -> `Qd4` threatens `Qg7#`.
    //       Look at **`r4r1k/ppp3pp/8/5N2/2B5/7Q/PPP2PPP/6K1`? `1. Qxh7+! Kxh7` (`g8` guarded by `Bc4`, `g6` guarded by `Nf5`, add `Rh1` on `e3` -> `2. Rh3+ Kg6` escapes!).**
    //       Add White pawn on `g4` (`Pf5` or `Pg5`? No, `Nh4`?): if Black has `Pg6` (`5r1k/ppp3pp` -> `g6` occupied by Black pawn!):
    //       TRACE `r4r1k/ppp4p/6p1/5N2/2B5/3R3Q/PPP2PPP/6K1 w - - 0 1`!!
    //       - Black: `Ra8, Rf8, Kh8, pawns a7, b7, c7, g6, h7`.
    //       - White: `Nf5` (guards `g7` AND `h6`!), `Bc4` (guards `g8`!), `Qh3` (aims at `h7`!), `Rd3`!
    //       - Check start: Is `Kh8` in check? `Bc4` attacks `g8`, NOT `h8`! `Nf5` attacks `g7, h6`, NOT `h8`! `Qh3` blocked by `Ph7`!
    //       - Move 1: **`1. Qxh7+!!`** (`h3h7`)!
    //         - Can `Kh8` go to `g8`? Guarded by `Bc4`!
    //         - Can `Kh8` go to `g7`? Guarded by `Nf5`!
    //         - So **`1... Kxh7` (`h8h7`) IS BLACK'S ONLY LEGAL MOVE!!**
    //       - Move 2: **`2. Rh3#`** (`d3h3`)!!
    //         - `Kh7` is checked by `Rh3` (`h8` and `h6` also covered by `Rh3`!)
    //         - `g8` guarded by `Bc4`!
    //         - `g7` guarded by `Nf5`!
    //         - `g6` occupied by Black's own `Pg6`!
    //         - Can any Black piece block on `h4, h5, h6`? NO!
    //         - Can `g6` pawn block? Pawns move down (`g5`), not sideways!
    //       **`1. Qxh7+!! Kxh7 2. Rh3#` WITH TRIPLE PIECE COORDINATION (`Bc4 + Nf5 + Rd3`) IS 100% FORCED AND UNIQUE!!**
    fen: 'r4r1k/ppp4p/6p1/5N2/2B5/3R3Q/PPP2PPP/6K1 w - - 0 1',
    solution: ['h3h7', 'h8h7', 'd3h3'],
  },
];
