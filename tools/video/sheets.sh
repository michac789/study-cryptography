#!/bin/bash
# Tile .cache/snaps/lectureN/*.jpg into 2x2 contact sheets in .cache/sheets/lectureN/ (for reviewing many stills).
cd "$(dirname "$0")/../.."
N=$1
mkdir -p ".cache/sheets/lecture$N" && find ".cache/sheets/lecture$N" -name '*.jpg' -delete
files=(.cache/snaps/lecture$N/*.jpg)
i=0; s=0
while [ $i -lt ${#files[@]} ]; do
  s=$((s+1)); args=()
  for k in 0 1 2 3; do f=${files[$((i+k))]:-${files[$i]}}; args+=(-i "$f"); done
  ffmpeg -loglevel error -y "${args[@]}" -filter_complex "[0][1][2][3]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0,scale=1920:-1" ".cache/sheets/lecture$N/s$(printf %02d $s).jpg"
  i=$((i+4))
done
ls ".cache/sheets/lecture$N" | sed "s|^|.cache/sheets/lecture$N/|"
