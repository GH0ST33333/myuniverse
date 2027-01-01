# My universe

For Ankita. A little world you scroll through: a meadow, a heart that's a bit too big, twelve flowers, and one that never fades.

## Open it

Open `index.html` in a browser. Everything it needs is in this folder.

## Change the words

All the text is in `index.html`. Look for the comments "The meadow", "The garden", "The flower in space" and "Your two names". Edit, save, refresh.

Her name written in stars is drawn from data, not text. To change it, edit `tools/name/` and run `npm run make:name`, then `npm run build`.

## Put it online

Upload `index.html` and the `assets` folder to any static host. This repo is private, but a hosted page isn't: anyone who has its link can open it.

## Change the 3D

```
npm install
npm start        # http://localhost:8000, rebuilds every time you save
npm run build    # writes assets/universe.js
```

| File | What it holds |
| --- | --- |
| `src/meadow.js` | The sky, the tree, the grass, him, and the story that plays as you scroll |
| `src/garden.js` | The twelve flowers, one for each month |
| `src/space.js` | The flower in space and her name in stars |
| `src/species.js`, `src/flowers.js`, `src/lily.js` | The shape and skin of every flower |
| `src/main.js` | Ties the scenes to the scroll and picks how much detail a device can take |
| `src/*-data.js`, `assets/clouds.webp` | Made by the scripts in `tools/`: `npm run make:skeleton`, `make:clouds`, `make:heart`, `make:name` |

The pictures in `assets/scenes` and `assets/flowers` show while the 3D loads, and replace it on devices that can't run it.

Please keep the credit line at the bottom of the page. The reason is in [CREDITS.md](CREDITS.md).
