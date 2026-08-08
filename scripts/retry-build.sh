#!/bin/bash
cd "/mnt/c/Users/USER/Downloads/nextroof-v24-final (1)/nextroof" || exit 1
for i in 1 2 3 4 5; do
  echo "=== Build attempt $i ==="
  bash scripts/deploy-azure.sh build --env staging --service backend --yes && echo "BUILD SUCCESS" && exit 0
  echo "Build failed, waiting 20s..."
  sleep 20
done
echo "All build attempts failed."
exit 1