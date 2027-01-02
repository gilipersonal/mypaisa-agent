#!/bin/sh
# MA-501: builds the five boards one at a time, then takes their pictures into $1. Everything ends by itself.
# The live views have to be there first (each round's own kit/build.py, with kit/vendor); $VIEWS names the docs/design folder that has them, if it is not this one.
cd "$(dirname "$0")" || exit 1
for b in "Home, being" "One asset" "One debt" "Search on" "Pictures of"; do perl -e 'alarm shift; exec @ARGV' 590 node build.cjs "$b" || exit 1; done
[ -z "$1" ] || perl -e 'alarm shift; exec @ARGV' 590 node look.cjs "$1"
