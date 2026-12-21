$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
node scripts/check.js
if ($LASTEXITCODE -ne 0) { exit 1 }
node --test "tests/*.test.js"
exit $LASTEXITCODE
