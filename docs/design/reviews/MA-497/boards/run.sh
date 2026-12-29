#!/bin/sh
# MA-497: builds the two boards one at a time, then takes their pictures into $1. Everything ends by itself.
# The live views have to be there first (python3 ../kit/build.py 3a, with kit/vendor); $VIEWS names the docs/design folder that has them, if it is not this one.
cd "$(dirname "$0")" || exit 1
for b in "Web v7" "iPhone v7"; do perl -e 'alarm shift; exec @ARGV' 590 node build.cjs "$b" || exit 1; done
[ -z "$1" ] || perl -e 'alarm shift; exec @ARGV' 300 node look.cjs "$1"
