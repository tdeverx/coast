#!/bin/sh
# Six looks of each made-up picture, so a year has more than twelve titles. They are made here and never go in the repo: sh coast-next/time/art.sh (needs ImageMagick).
cd "$(dirname "$0")" && mkdir -p art
for file in ../for-you/art/*.webp; do
  name=$(basename "$file" .webp); id=${name%-*}; shape=${name##*-}
  [ "$shape" = tall ] && size=240x360 || size=960x540
  look=0
  for turn in 100 126 160 178 70 86; do
    [ $((look % 2)) = 1 ] && flip=-flop || flip=+flop
    [ $flip = +flop ] && flip=
    convert "$file" $flip -modulate 100,$([ $turn = 100 ] && echo 100 || echo 82),$turn -resize $size -quality 66 "art/$id-$look-$shape.webp" &
    look=$((look + 1))
  done
  wait
done
