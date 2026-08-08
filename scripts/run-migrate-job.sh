#!/bin/bash
NS="nextroof-staging"
ACR="nextroofstagings1acr.azurecr.io"
for i in 1 2 3 4 5 6 7 8; do
  out=$(cat <<'EOF' | kubectl apply -f - 2>&1
apiVersion: batch/v1
kind: Job
metadata:
  name: nextroof-migrate
  namespace: nextroof-staging
spec:
  backoffLimit: 3
  ttlSecondsAfterFinished: 300
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: nextroofstagings1acr.azurecr.io/nextroof-api-gateway:latest
          command: ["node", "dist/apps/api-gateway/scripts/run-migrations.js"]
          envFrom:
            - secretRef:
                name: nextroof-backend-secrets
          env:
            - name: NODE_ENV
              value: production
EOF
)
  if [ $? -eq 0 ]; then echo "$out"; echo "APPLIED"; break; fi
  sleep 8
done