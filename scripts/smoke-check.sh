#!/bin/bash
echo "=== services ==="
kubectl get svc -n nextroof-staging 2>&1
echo ""
echo "=== ingress ==="
kubectl get ingress -n nextroof-staging 2>&1
echo ""
echo "=== api-gateway health (in-cluster via exec) ==="
for i in 1 2 3 4 5; do
  out=$(kubectl exec -n nextroof-staging deploy/nextroof-api-gateway -- wget -qO- http://localhost:3000/api/v1/health/live 2>&1)
  [ $? -eq 0 ] && { echo "$out"; break; }
  sleep 5
done