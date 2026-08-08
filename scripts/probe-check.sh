#!/bin/bash
for i in 1 2 3 4 5; do
  pod=$(kubectl get deploy -n nextroof-staging -o jsonpath='{.items[*].metadata.name}' 2>&1)
  [ -n "$pod" ] && break
  sleep 5
done
echo "=== probes for kiki ==="
kubectl get deploy -n nextroof-staging nextroof-kiki-service -o jsonpath='{.spec.template.spec.containers[0].livenessProbe}' 2>&1
echo ""
echo "=== describe newest kiki pod ==="
np=$(kubectl get pods -n nextroof-staging -l app=nextroof-kiki-service --sort-by=.metadata.creationTimestamp -o jsonpath='{.items[-1].metadata.name}' 2>&1)
echo "pod: $np"
kubectl describe pod -n nextroof-staging "$np" 2>&1 | tail -40