param([ValidateSet('save','read','forget')][string]$Action='save')
$ErrorActionPreference='Stop'
$dir = Join-Path $env:LOCALAPPDATA 'LeetPilot'
$path = Join-Path $dir 'github.dpapi'
if ($Action -eq 'save') {
  [void][System.IO.Directory]::CreateDirectory($dir)
  $token = Read-Host 'Fine-grained token for one private practice repository' -AsSecureString
  ConvertFrom-SecureString $token | Set-Content -LiteralPath $path -Encoding ascii
} elseif ($Action -eq 'forget') {
  if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
} elseif (Test-Path -LiteralPath $path) {
  $secure = Get-Content -LiteralPath $path | ConvertTo-SecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Console]::Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
