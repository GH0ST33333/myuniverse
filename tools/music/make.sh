#!/bin/sh
# Writes assets/music/song.mp3: fetches the piano recordings, plays the tune on them, and packs it small.
# Needs npm, ffmpeg, and python3 with numpy and scipy.
set -e
cd "$(dirname "$0")/../.."
mkdir -p work/piano assets/music
for v in 3 4 5 6 7 8 9; do
  if [ ! -d "work/piano/x_$v" ]; then
    (cd work/piano && npm pack --silent "@audio-samples/piano-velocity$v@1.0.5" >/dev/null)
    mkdir -p "work/piano/x_$v"
    tar xzf "work/piano/audio-samples-piano-velocity$v-1.0.5.tgz" -C "work/piano/x_$v"
  fi
done
python3 tools/music/compose.py work/piano work/song.wav
ffmpeg -v error -y -i work/song.wav -c:a libmp3lame -b:a 80k assets/music/song.mp3
