# Builds dist\CodeHillclimb and dist\CodeHillclimb-<version>-windows-x64.zip
#   build.ps1                      needs Python 3.12 or newer. Its packages go in build\venv, not in your Python
#   build.ps1 -Venv <folder>       use a virtual environment that already has the packages of requirements.txt
param([string]$Python = 'py', [string]$Venv)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$build = Join-Path $root 'build'; $dist = Join-Path $root 'dist'; $app = Join-Path $dist 'CodeHillclimb'
function Invoke-Step { param([string]$Exe, [string[]]$Arguments) & $Exe @Arguments; if ($LASTEXITCODE) { throw "Failed: $Exe $Arguments" } }

if (-not (Test-Path $build)) { [void](New-Item -ItemType Directory $build) }
if ($Venv) {
    $tool = Join-Path $Venv 'Scripts\python.exe'
} else {
    $tool = Join-Path $build 'venv\Scripts\python.exe'
    if (-not (Test-Path $tool)) { Invoke-Step $Python @('-m', 'venv', (Join-Path $build 'venv')) }
    Invoke-Step $tool @('-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', '-r', (Join-Path $PSScriptRoot 'requirements.txt'))
}
Invoke-Step $tool @((Join-Path $PSScriptRoot 'icon.py'), (Join-Path $build 'code-hillclimb.ico'))
Invoke-Step $tool @('-m', 'PyInstaller', '--noconfirm', '--log-level', 'WARN', '--distpath', $dist, '--workpath', (Join-Path $build 'work'), (Join-Path $PSScriptRoot 'CodeHillclimb.spec'))
Invoke-Step $tool @((Join-Path $PSScriptRoot 'licenses.py'), (Join-Path $app 'THIRD_PARTY_LICENSES.txt'))
Copy-Item (Join-Path $PSScriptRoot 'install.ps1'), (Join-Path $PSScriptRoot 'install.cmd'), (Join-Path $root 'LICENSE'), (Join-Path $root 'README.md') $app
$version = (Get-Item (Join-Path $app 'CodeHillclimb.exe')).VersionInfo.ProductVersion
$zip = Join-Path $dist "CodeHillclimb-$version-windows-x64.zip"
Compress-Archive -Path $app -DestinationPath $zip -Force
Write-Output "$zip"
