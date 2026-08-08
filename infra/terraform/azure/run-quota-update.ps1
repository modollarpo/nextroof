az quota update --resource-name cores --scope "/subscriptions/CHANGE_ME/providers/Microsoft.Compute/locations/swedencentral" --limit-object value=100 --resource-type dedicated 2>&1
"QUOTA_UPDATE_DONE" | Out-File -FilePath "C:\Users\USER\Downloads\nextroof-v24-final (1)\nextroof\infra\terraform\azure\quota-update.done"
