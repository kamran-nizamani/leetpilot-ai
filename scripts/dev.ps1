$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
node --env-file-if-exists=.env backend/start.js
exit $LASTEXITCODE
