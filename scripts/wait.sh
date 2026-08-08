#!/bin/bash
for i in $(seq 1 12); do
  st=$(kubectl get pods -n nextroof-staging -l 'app' 2>&1)
  sleep 8
  echo "--- poll $i ---"
done
# Get newest pods and their status
kubectl get pods -n nextroof-staging --sort-by=.metadata.creationTimestamp 2>&1 | tail -12