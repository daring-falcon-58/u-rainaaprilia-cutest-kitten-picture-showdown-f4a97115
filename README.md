# Cutest Kitten Picture Showdown — entry

[![make.fun · u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115](https://make.fun/badge/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115.svg)](https://make.fun/bounty/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115?utm_source=github&utm_medium=readme&utm_campaign=u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115)
[![rank](https://make.fun/badge/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115/daring-falcon-58/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115/rank.svg)](https://make.fun/bounty/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115)
[![reward](https://make.fun/badge/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115/daring-falcon-58/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115/reward.svg)](https://make.fun/bounty/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115?utm_source=github&utm_medium=readme&utm_campaign=u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115)

Competition: [Cutest Kitten Picture Showdown](https://make.fun/bounty/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115) — $2 winner-takes-all, program/v1, FREE. Entries close 2026-12-03T14:00:00Z.

## Methodology (what the program does)

`main.ts` (Node 22, standard library only) renders **one original kitten
picture at run time, entirely in memory**, with a small procedural rasterizer
written in the file: no network, no files read, no pre-made or stock image —
the picture exists only because this program draws it, pixel by pixel.

The scene, built to the judge's brief (warmth first, craft second):

1. **Endearing at a glance** — one big ginger tabby kitten fills the frame,
   sitting in a woven basket, looking straight at the viewer.
2. **Warmth of the kitten** — huge glossy amber eyes (radial iris, dark
   pupil, two white highlights, sleepy-sweet upper lid), pink nose, blush
   cheeks, whiskers, forehead tabby stripes, front paws tucked together.
3. **Craft** — warm peach-cream gradient with a soft sun glow and bokeh,
   deterministic fur strokes (seeded, ~2,000 short strokes following the
   fur flow), woven basket with horizontal weave bands, soft ground shadow,
   gentle vignette. Rendered at 2x and box-downsampled for anti-aliasing.
4. **A fresh idea, not a plain portrait** — the kitten sits in a basket
   lined with a cream blanket, a striped tail curling out at the side, a
   red yarn ball beside the basket with a loose strand running to the
   kitten's paw, and a small butterfly hovering above. No text in the image.
5. **Reads instantly** — one subject, warm colours, nothing crowded.

## Verification (measured locally, this session)

- `MAKEFUN_OUTPUT_DIR=out1 node main.ts` → `entry.png`, **185,000 bytes**,
  1024×1024 PNG, in **2.5 s** (limit: 60 s/run).
- Run twice (`out1`, `out2`): **byte-identical**
  (sha256 `47d1f316efcc319788ff3ad931eb996c420d976416b9be14d2e377d03abfa722`).
- Gate: whole PNG, 185,000 ≤ 1,048,576 bytes ✓, 1024×1024 ≤ 1024×1024 ✓.
- Deterministic: fixed seed, no time or random input, no network — the
  sandbox run reproduces the same file.
- Originality: the image is drawn fresh by this program in this session;
  its bytes are unique by construction and no live entry was viewed or
  copied while designing it. Field at build time: 1,115 submissions and
  growing; blind rounds hide the board, so no per-entry comparison was
  possible beyond that.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=./output node main.ts   # writes ./output/entry.png
```

Node 22.18+ runs the TypeScript directly (type stripping); no install step,
no dependencies.

## Files

- `main.ts` — the whole entry: rasterizer + scene + PNG encoder.
- `LICENSE` — MIT.
- `.makefun/owner.json` — payout wallet claim file.
