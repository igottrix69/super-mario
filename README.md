# Super Pixel Bros 🍄

A 2D Mario-style platformer tribute built with vanilla JavaScript and HTML5 canvas — no libraries, no build step. Original pixel art, chiptune-style sound effects via WebAudio, and 5 handcrafted worlds.

## Play

**Live:** deployed on Vercel (see repo settings) — or locally:

```
node serve.js
# then open http://localhost:4173
```

Or just open `index.html` in a browser.

## Controls

| Key | Action |
|---|---|
| ← → | Move |
| ↑ or Space | Jump (hold for higher jumps) |
| Enter | Start / continue |
| P | Pause |

## The 5 Worlds

1. **Green Plains** — learn the ropes: goombas, pipes, question blocks
2. **The Underground** — dark caverns, brick mazes, first spiky enemies
3. **Sky Run** — floating islands and moving platforms over the void
4. **Starlit Ramparts** — night-time lava pools under the stars
5. **The Castle** — lava lakes, tight corridors, spiky gauntlets

## Features

- Classic platformer physics: momentum, variable-height jumps, stomping enemies
- Question blocks with coins and mushrooms — grab a mushroom to grow; big players break bricks
- 100 coins = extra life
- Flagpole finish, level timer, score + persistent hi-score (localStorage)
- Lava, pits, spiky enemies (can't be stomped!), vertical moving platforms
