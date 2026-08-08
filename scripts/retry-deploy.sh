#!/bin/bash
cd "/mnt/c/Users/USER/Downloads/nextroof-v24-final (1)/nextroof"
for i in 1 2 3 4 5 6 7 8 9 10; do
  echo "=== Attempt $i ==="
  bash scripts/deploy-azure.sh deploy --env staging --yes && echo "SUCCESS" && exit 0
  echo "Failed, waiting 20s..."
  sleep 20
done
echo "All attempts failed."
exit 1
