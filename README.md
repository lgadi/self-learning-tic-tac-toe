# Self-learning tic-tac-toe

A tic-tac-toe game for zero, one or two players. The computer player starts out knowing only the rules and gets better by learning from the games it plays.

## Run it

Download or clone the repository and open `index.html` in a browser. There is nothing to install or build.

The page loads two fonts from Google Fonts. Without a connection it uses your system font instead and plays the same.

## Play

- **0 players:** watch the computer play itself, or have it practice 100, 1,000 or 5,000 games in a row.
- **1 player:** play against the computer as X or O.
- **2 players:** share the screen. The computer learns from these games too.

**Show its thinking** puts a number on each free square: how good that move looks to the computer right now, from 0 (a sure loss) to 100 (a sure win).

What it has learned is kept in your browser's local storage, so it is still there when you come back. **Wipe its memory and start over** takes it back to knowing only the rules.

## How it learns

The computer has no opening book, no strategy tips and no look-ahead search. It knows which moves are legal and how a game ends.

1. It keeps a value between 0 and 1 for each position it has seen: how good that position is for the player who just moved into it. A position it hasn't seen counts as 0.5.
2. To choose a move, it looks at the position each legal move leads to and picks the one with the highest value. Ties are broken at random.
3. After every game it goes back through the positions, last one first. Each value moves toward 1 minus the value of the opponent's best reply. Wins and losses at the end of a game spread back to earlier positions this way.
4. In practice games, 15% of its moves are random, so that it keeps finding new positions.

Rotations and mirror images count as the same position. That leaves 765 distinct positions, and 626 of them are worth learning: the rest are finished games and the empty board.

### How good it gets

These are averages over 20 separate learners, each playing 1,000 games against a player that moves at random:

| Practice games | Games lost |
| ---: | ---: |
| 0 | 25.9% |
| 100 | 19.9% |
| 1,000 | 0.3% |
| 2,000 | 0.02% |
| 5,000 | 0% |

After 5,000 practice games, a check of every possible line of play found no way to beat any of the 20 learners.

## Files

- `index.html`: the page and its styles
- `core.js`: the rules, the learning player and the practice games, with no dependency on the page
- `app.js`: the board, the controls, the statistics and saving
