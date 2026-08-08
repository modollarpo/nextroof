$base = 'C:\Users\USER\Downloads\nextroof-v24-final (1)\nextroof'
foreach ($d in @('backend','frontend','mobile')) {
    $path = Join-Path $base $d
    if (Test-Path $path) {
        $sum = (Get-ChildItem $path -Recurse -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
        '{0}: {1:N1} MB' -f $d, ($sum / 1MB)
    } else {
        '{0}: MISSING' -f $d
    }
}
$nd = Join-Path $base 'backend\node_modules'
'{0} node_modules exists: {1}' -f 'backend', (Test-Path $nd)
$nd2 = Join-Path $base 'frontend\node_modules'
'{0} node_modules exists: {1}' -f 'frontend', (Test-Path $nd2)
