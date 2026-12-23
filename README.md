# Self-learning tic-tac-toe

A tic-tac-toe game for zero, one or two players. The computer player starts out knowing only the rules and gets better by learning from the games it plays.

## Run it

Download or clone the repository and open `index.html` in a browser. The compiled JavaScript is included in `dist/`, so you can play without installing anything or starting a server. If you edit the TypeScript sources, [rebuild the game](#development) before refreshing the page.

The offline VECTOR terminal opens with a movie-inspired password prompt. Input is case-insensitive. The page compares a SHA-256 digest locally and never saves the entry. This is a game feature, not access control. Audio is optional and starts muted.

## VECTOR finale

Choose **0 players** and run a practice batch, or keep playing normally. The DEFCON display advances as the learner encounters more positions. After a game, a practice batch or login, VECTOR checks every possible opposing reply and every tied choice it might make as X and O. The check never trains the computer. Once neither side can beat it, DEFCON reaches 1 and the finale plays automatically.

The four fictional conflict scenarios are scripted. Use **Skip sequence** or Escape to jump to the decision. Reduced-motion mode opens the decision immediately and offers a static review. With audio enabled, narration uses an English voice if one is installed locally.

**Play again** opens a one-player game. **Terminate session** returns to the password prompt. The **Replay finale** button stays unlocked in this browser until you wipe the learner's memory. DEFCON returns to 5 after the finale.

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

## Development

Edit the strict TypeScript sources in `src/`. With Node.js 24 or newer and npm installed, run:

```sh
npm ci
npm test
npm run build
```

Run the build again after source changes and commit the generated JavaScript in `dist/` alongside the sources. The page loads classic scripts in order, so you can open it directly from disk. To share a playable copy, keep `index.html` and the `dist/` folder together.

- `index.html` contains the page and its styles.
- `src/core.ts` implements the rules, learning player and practice games independently of the page.
- `src/finale.ts` controls the simulation sequence, narration and replay.
- `src/app.ts` handles the board, controls, statistics and browser storage.

## GitHub Actions

Every push and pull request runs type checking and tests against the TypeScript sources. Once they pass, the workflow builds the game and uploads a `self-learning-tic-tac-toe` artifact. Download it from the workflow run in the Actions tab, extract the ZIP, and open `index.html`. The workflow leaves the repository unchanged.
