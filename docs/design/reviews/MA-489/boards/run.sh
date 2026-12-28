#!/bin/sh
# MA-489: builds the boards one at a time, then takes their pictures into $1. Everything ends by itself.
cd "$(dirname "$0")" || exit 1
for b in "Web v6 · An asset page 1a" "Web v6 · An asset page 1a states" "Web v6 · Asset tags 2a" "Web v6 · Lit figures 3a" "iPhone v6 · An asset page 1a" "iPhone v6 · An asset page 1a states" "iPhone v6 · Asset tags 2a" "iPhone v6 · Lit figures 3a" "Tags and lit figures"; do perl -e 'alarm shift; exec @ARGV' 420 node build.cjs "$b" || exit 1; done
[ -z "$1" ] || perl -e 'alarm shift; exec @ARGV' 300 node look.cjs "$1"
