#!/bin/bash
for i in 1 2 3 4 5 6 7 8; do
  out=$(kubectl get pods -n nextroof-staging -o wide 2>&1)
  code=$?
  if [ $code -eq 0 ] && [ -n "$out" ]; then
    echo "$out"
    exit 0
  fi
  sleep 10
done
echo "LAST: $out"
exit 1