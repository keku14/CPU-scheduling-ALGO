$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

$python = Get-Command python -ErrorAction SilentlyContinue
$runner = if ($python) { "python" } elseif (Get-Command py -ErrorAction SilentlyContinue) { "py" } else { $null }

if (-not $runner) {
  Write-Host "Python was not found. Install Python or use VS Code Live Server."
  exit 1
}

$port = 5500
while ((Test-NetConnection -ComputerName 127.0.0.1 -Port $port -InformationLevel Quiet) -eq $true) {
  $port++
}

Write-Host "Starting CPU Scheduling Visualizer at http://localhost:$port"
Write-Host "Press Ctrl+C to stop the server."

if ($runner -eq "py") {
  py -m http.server $port
} else {
  python -m http.server $port
}
