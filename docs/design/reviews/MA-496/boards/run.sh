#!/bin/sh
# MA-496: builds the live views of 1d, then the two boards one at a time, then takes their pictures into $1. Everything ends by itself.
# The views need ../../MA-497/kit/vendor (three.js r169, which git ignores).
cd "$(dirname "$0")" || exit 1
python3 ../kit/build.py 1d || exit 1
for b in "Web v7" "iPhone v7"; do perl -e 'alarm shift; exec @ARGV' 590 node build.cjs "$b" || exit 1; done
[ -z "$1" ] || perl -e 'alarm shift; exec @ARGV' 300 node look.cjs "$1"
