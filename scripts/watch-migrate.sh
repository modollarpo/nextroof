#!/bin/bash
echo "=== waiting for job ==="
for i in $(seq 1 30); do
  st=$(kubectl get job nextroof-migrate -n nextroof-staging -o jsonpath='{.status.conditions[?(@.type=="Complete")].status}{.status.conditions[?(@.type=="Failed")].status}' 2>&1)
  sleep 10
  if echo "$st" | grep -q "True"; then echo "JOB COMPLETE"; break; fi
  if echo "$st" | grep -q "False"; then echo "JOB FAILED"; break; fi
done
echo "=== pod status ==="
kubectl get pods -n nextroof-staging -l job-name=nextroof-migrate 2>&1
echo "=== logs ==="
kubectl logs -n nextroof-staging job/nextroof-migrate --tail=60 2>&1