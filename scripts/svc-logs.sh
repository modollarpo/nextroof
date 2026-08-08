#!/bin/bash
for svc in nextroof-blockchain-service nextroof-kiki-service nextroof-payments-service; do
  echo "############ $svc ############"
  for i in 1 2 3 4 5; do
    out=$(kubectl logs -n nextroof-staging deploy/$svc --tail=25 2>&1)
    [ $? -eq 0 ] && break
    sleep 6
  done
  echo "$out"
  echo ""
done