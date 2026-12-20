Set-Location (Join-Path $PSScriptRoot '..')
node scripts/build.js
exit $LASTEXITCODE
