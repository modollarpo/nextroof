#!/bin/bash
KV="nextroof-staging-s1-kv2"
DBURL=$(az keyvault secret show --vault-name "$KV" --name database-url --query value -o tsv 2>/dev/null)
PCONN=$(az keyvault secret show --vault-name "$KV" --name postgres-connection-string --query value -o tsv 2>/dev/null)
KAFKAB=$(az keyvault secret show --vault-name "$KV" --name kafka-brokers --query value -o tsv 2>/dev/null)
KAFKAP=$(az keyvault secret show --vault-name "$KV" --name kafka-sasl-password --query value -o tsv 2>/dev/null)
JWT="nextroof-production-jwt-secret-atleast-64-char-long-0000"
JWRF="nextroof-production-refresh-secret-atleast-64-char-long-0000"
ENCK="0123456789abcdef0123456789abcdef"

kubectl -n nextroof-staging delete secret nextroof-backend-secrets 2>/dev/null || true
kubectl -n nextroof-staging create secret generic nextroof-backend-secrets \
  --from-literal=DATABASE_URL="$DBURL" \
  --from-literal=REDIS_URL="redis://nextroof-redis.nextroof-staging:6379" \
  --from-literal=REDIS_HOST="nextroof-redis" \
  --from-literal=REDIS_PORT="6379" \
  --from-literal=JWT_SECRET="$JWT" \
  --from-literal=JWT_REFRESH_SECRET="$JWRF" \
  --from-literal=ENCRYPTION_KEY="$ENCK" \
  --from-literal=KAFKA_BROKERS="$KAFKAB" \
  --from-literal=KAFKA_SASL_PASSWORD="$KAFKAP" \
  --from-literal=NODE_ENV="production" \
  --from-literal=SERVICE_NAME="api-gateway"
echo "EXIT: $?"