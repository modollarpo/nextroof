#!/bin/bash
kubectl get deploy -n nextroof-staging -o custom-columns=NAME:.metadata.name,READY:.status.readyReplicas,AVAIL:.status.availableReplicas,DESIRED:.spec.replicas 2>&1