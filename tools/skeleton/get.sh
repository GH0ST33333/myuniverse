#!/bin/sh
# Fetches the bones (BodyParts3D, see CREDITS.md) listed in pick.tsv.
mkdir -p work/bones/stl
B=https://raw.githubusercontent.com/Kevin-Mattheus-Moerman/BodyParts3D/main/assets/BodyParts3D_data/stl
cut -f1 tools/skeleton/pick.tsv | xargs -P 8 -I{} sh -c 'test -s work/bones/stl/{}.stl || curl -sS -f -m 120 -o work/bones/stl/{}.stl '$B'/{}.stl || echo "could not fetch {}"'
