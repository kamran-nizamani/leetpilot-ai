$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
node -e "const [major,minor]=process.versions.node.split('.').map(Number);if(major!==24||minor<14)throw Error('Use Node.js 24.14 or newer within 24.x')"
if ($LASTEXITCODE -ne 0) { exit 1 }
node scripts/check.js
if ($LASTEXITCODE -ne 0) { exit 1 }
node scripts/build.js
exit $LASTEXITCODE
