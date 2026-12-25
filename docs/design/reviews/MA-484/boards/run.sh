#!/bin/sh
# MA-484: builds both boards, then takes their pictures into $1 (a caption filter may follow). Everything ends by itself.
cd "$(dirname "$0")" && perl -e 'alarm shift; exec @ARGV' 170 node build.cjs && cd ../../.. || exit 1
perl -e 'alarm shift; exec @ARGV' 110 python3 -m http.server 8791 --bind 127.0.0.1 >/dev/null 2>&1 & S=$!
sleep 1; PORT=8791 perl -e 'alarm shift; exec @ARGV' 100 node reviews/MA-484/boards/look.cjs "$@"; kill $S
