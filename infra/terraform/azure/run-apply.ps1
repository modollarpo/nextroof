$env:AZURE_SUBSCRIPTION_ID = "CHANGE_ME"
$env:AZURE_TENANT_ID = "96cb1af7-f1d4-4a65-ab32-2d641c985725"
Set-Location -Path "C:\Users\USER\Downloads\nextroof-v24-final (1)\nextroof\infra\terraform\azure"
terraform apply -auto-approve 2>&1 | Tee-Object -FilePath "C:\Users\USER\Downloads\nextroof-v24-final (1)\nextroof\infra\terraform\azure\apply.log"
