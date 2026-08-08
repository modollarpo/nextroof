#!/bin/bash
echo "=== api-gateway deployment ==="
kubectl get deploy nextroof-api-gateway -n nextroof-staging -o yaml 2>&1 | grep -E "serviceAccountName|image:|name: nextroof" | head -20
echo "=== events ==="
kubectl get events -n nextroof-staging --sort-by=.lastTimestamp 2>&1 | tail -25
echo "=== sa in ns ==="
kubectl get sa -n nextroof-staging 2>&1