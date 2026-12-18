#!/usr/bin/env bash
set -euo pipefail

node --test
node --check server.js
for file in src/*.js; do
  node --check "$file"
done
