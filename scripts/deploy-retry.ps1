$maxAttempts = 5
$attempt = 0
while ($attempt -lt $maxAttempts) {
    $attempt++
    Write-Host "Attempt $attempt of $maxAttempts..."
    $result = & bash scripts/deploy-azure.sh deploy --env staging --yes 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Deploy succeeded!"
        exit 0
    }
    Write-Host "Attempt $attempt failed, retrying in 15 seconds..."
    Start-Sleep -Seconds 15
}
Write-Host "All attempts failed."
exit 1
