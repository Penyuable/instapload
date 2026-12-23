$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$portableBin = Join-Path $projectRoot '.tools/w64devkit/bin'
if (Test-Path -LiteralPath $portableBin) { $env:PATH = "$portableBin;$env:PATH" }
Push-Location (Join-Path $projectRoot 'services/api')
try { cargo run; if ($LASTEXITCODE -ne 0) { throw "API exited with code $LASTEXITCODE" } }
finally { Pop-Location }
