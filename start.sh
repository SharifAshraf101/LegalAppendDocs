#!/bin/bash
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
[ -f .next/BUILD_ID ] || npm run build
node scripts/launch.mjs
