$tok = Get-Content "C:\Users\USER\AppData\Local\Temp\opencode\agent-token.txt" -Raw
$H = @{ Authorization = "Bearer $tok"; 'Content-Type' = 'application/json' }
$b = 'http://localhost:3100/api/v1'
Write-Output "=== GET wallets/my (read check) ==="
try { $x = Invoke-WebRequest -Uri "$b/wallets/my" -Headers $H -UseBasicParsing -TimeoutSec 20; Write-Output "READ $($x.StatusCode) in fast: $($x.Content)" } catch { Write-Output "READ FAIL: $($_.Exception.Message)" }
Write-Output "=== POST transfer ==="
$body = @{ toWalletId = '7d80c888-c9c0-4a16-ae14-bc1cb0d95c9f'; amount = 2; currency = 'GBP'; description = 'perf probe 2' } | ConvertTo-Json
$sw = [System.Diagnostics.Stopwatch]::StartNew()
try { $x = Invoke-WebRequest -Uri "$b/wallets/transfer" -Method POST -Headers $H -Body $body -UseBasicParsing -TimeoutSec 45; $sw.Stop(); Write-Output "POST $($x.StatusCode) in $($sw.ElapsedMilliseconds)ms: $($x.Content)" } catch { $sw.Stop(); Write-Output "POST FAIL in $($sw.ElapsedMilliseconds)ms: $($_.Exception.Message)" }
