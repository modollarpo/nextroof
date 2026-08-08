#!/bin/bash
echo "=== s1 namespaces ==="
kubectl get ns 2>&1 | grep -iE "nextroof|external|ingress|cert" 
echo "=== s1 helm releases ==="
"/mnt/c/Users/USER/AppData/Local/Temp/opencode/helm.exe" list -A 2>&1 | grep -iE "nextroof|external|ingress|cert"