#!/bin/sh
set -eu

cd apps/storefront

for file in "$@"; do
  relative_file=${file#apps/storefront/}
  ESLINT_USE_FLAT_CONFIG=false node node_modules/eslint/bin/eslint.js --fix --max-warnings=0 -- "$relative_file"
done
