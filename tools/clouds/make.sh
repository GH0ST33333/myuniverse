#!/bin/sh
# Renders the sky: about a minute. Needs gcc, Python, numpy and Pillow.
set -e
mkdir -p work/clouds
gcc -O3 -march=native -ffast-math -fopenmp tools/clouds/clouds.c -o work/clouds/clouds -lm
work/clouds/clouds 3072 960 -112 38 -1 35 > work/clouds/c.raw
python3 tools/clouds/pack.py
