#!/bin/bash
for i in 1 2 3 4 5 6; do
  out=$(kubectl get secret -n nextroof-staging -l owner=helm 2>&1)
  code=$?
  if [ $code -eq 0 ]; then
    echo "=== s1 nextroof-staging helm secrets ==="
    echo "$out"
    out2=$(kubectl get secret -n nextroof-staging 2>&1)
    echo "=== all secrets ==="
    echo "$out2"
    exit 0
  fi
  sleep 8
done
echo "FAILED"
exit 1