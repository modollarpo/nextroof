#!/bin/bash
for svc in nextroof-blockchain-service nextroof-kiki-service nextroof-payments-service; do
  echo "############ $svc (newest pods) ############"
  for i in 1 2 3 4 5; do
    # get newest pod
    pod=$(kubectl get pods -n nextroof-staging -l app=$svc --sort-by=.metadata.creationTimestamp -o jsonpath='{.items[-1].metadata.name}' 2>&1)
    [ -n "$pod" ] && break
    sleep 5
  done
  for i in 1 2 3 4 5; do
    out=$(kubectl logs -n nextroof-staging $pod --tail=30 2>&1)
    [ $? -eq 0 ] && break
    sleep 5
  done
  echo "### $pod ###"
  echo "$out"
  echo ""
done