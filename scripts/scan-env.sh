#!/bin/bash
echo "=== getOrThrow keys ==="
rg -o --no-filename "getOrThrow\(['\"][A-Z_.0-9]+['\"]\)" "nextroof/backend" | sort -u
echo "=== get keys ==="
rg -o --no-filename "\.get\(['\"][A-Z_.0-9]+['\"]" "nextroof/backend" | sort -u
echo "=== process.env keys ==="
rg -o --no-filename "process\.env\.[A-Z_0-9]+" "nextroof/backend" | sort -u