#!/bin/bash
for dep in nextroof-api-gateway nextroof-kiki-service nextroof-blockchain-service nextroof-payments-service; do
  echo "=== restarting $dep ==="
  for i in 1 2 3 4 5; do
    out=$(kubectl rollout restart deploy/$dep -n nextroof-staging 2>&1)
    [ $? -eq 0 ] && { echo "$out"; break; }
    sleep 6
  done
done
echo "=== waiting 60s ==="
sleep 60
kubectl get pods -n nextroof-staging 2>&1