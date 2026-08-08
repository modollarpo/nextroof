#!/bin/bash
echo "=== deploy ==="
kubectl get deploy -n nextroof-staging 2>&1
echo "=== rs ==="
kubectl get rs -n nextroof-staging 2>&1
echo "=== sa ==="
kubectl get sa -n nextroof-staging 2>&1