#!/bin/bash
for i in 1 2 3 4 5 6 7 8; do
  out=$(kubectl logs -n nextroof-staging deploy/nextroof-api-gateway --tail=40 2>&1)
  code=$?
  if [ $code -eq 0 ]; then echo "$out"; exit 0; fi
  sleep 8
done
echo "FAILED"
exit 1