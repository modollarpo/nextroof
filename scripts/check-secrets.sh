#!/bin/bash
kubectl get clustersecretstore 2>&1
echo "--- externalsecrets in nextroof-staging ---"
kubectl get externalsecret -n nextroof-staging 2>&1
echo "--- secrets in nextroof-staging ---"
kubectl get secret -n nextroof-staging 2>&1