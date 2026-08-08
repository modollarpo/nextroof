#!/bin/bash
echo "=== nodes ==="
kubectl get nodes -o wide 2>&1
echo "=== rs api-gateway events ==="
kubectl describe rs nextroof-api-gateway-7b9dc7c7cb -n nextroof-staging 2>&1 | grep -A4 -iE "events:|warning|error|forbidden|unschedulable" | head -20