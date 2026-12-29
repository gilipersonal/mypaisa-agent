#!/bin/sh
# MA-496: builds the live views, then the four boards one at a time, then takes their pictures into $1. Everything ends by itself.
cd "$(dirname "$0")" || exit 1
for l in 1b 1c; do python3 ../kit/build.py $l || exit 1; done
for b in "Web v7 · Debts islands 1b" "Web v7 · Debts tickets 1c" "iPhone v7 · Debts islands 1b" "iPhone v7 · Debts tickets 1c"; do perl -e 'alarm shift; exec @ARGV' 560 node build.cjs "$b" || exit 1; done
[ -z "$1" ] || perl -e 'alarm shift; exec @ARGV' 300 node look.cjs "$1"
