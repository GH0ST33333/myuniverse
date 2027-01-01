# My universe

For Ankita. A little world you scroll through: a meadow, a heart that's a bit too big, twelve flowers, one that never fades, and fireworks at midnight.

## Open it

Open `index.html` in a browser. Everything it needs is in this folder.

## Change the words

All the text is in `index.html`. Look for the comments "The meadow", "The garden", "The flower in space", "Your two names" and "Happy New Year". Edit, save, refresh.

Her name written in stars is drawn from data, not text. To change it, edit `tools/name/` and run `npm run make:name`, then `npm run build`.

## Use your own song

There are two ways.

**A YouTube or Spotify link.** Open `song.js`, paste the link between the quotes and save. When the music button is pressed, a small YouTube or Spotify player opens in the corner. Good to know:

- It works once the page is online, or with `npm start`. YouTube won't play in a page opened straight from a folder.
- YouTube wants its player to stay in sight, so it can't be hidden. It may show ads, and some videos can't be played outside YouTube.
- Spotify plays a short preview to anyone who isn't signed in to Spotify in that browser.
- On a phone you may have to press play once more inside the player.
- Use the full link. Short `spotify.link` ones don't work.

**An MP3.** Leave `song.js` empty and replace `assets/music/song.mp3` with your own file, keeping the name. This is the smoothest: no player, no ads, no sign-in. Then delete the sentence about the piano from the credit line at the bottom of `index.html`, because it's only about the tune that's there now. If the page goes online, use a song you're allowed to share.

The music never starts by itself: browsers don't allow that. No music at all? Delete the line with `class="tune"` in `index.html`.

## Put it online

Upload `index.html`, `song.js` and the `assets` folder to any static host. This repo is private, but a hosted page isn't: anyone who has its link can open it.

## Change the 3D

```
npm install
npm start        # http://localhost:8000, rebuilds every time you save
npm run build    # writes assets/universe.js
```

| File | What it holds |
| --- | --- |
| `src/meadow.js` | The sky, the tree, the grass, him, and the story that plays as you scroll |
| `src/fireworks.js` | The fireworks at the end: every kind of shell and its colours |
| `src/music.js` | The music button |
| `src/garden.js` | The twelve flowers, one for each month |
| `src/space.js` | The flower in space and her name in stars |
| `src/species.js`, `src/flowers.js`, `src/lily.js` | The shape and skin of every flower |
| `src/main.js` | Ties the scenes to the scroll and picks how much detail a device can take |
| `src/*-data.js`, `assets/clouds.webp`, `assets/music/song.mp3` | Made by the scripts in `tools/`: `npm run make:skeleton`, `make:clouds`, `make:heart`, `make:name`, `make:music` |

The pictures in `assets/scenes` and `assets/flowers` show while the 3D loads, and replace it on devices that can't run it.

Please keep the credit line at the bottom of the page. The reason is in [CREDITS.md](CREDITS.md).
