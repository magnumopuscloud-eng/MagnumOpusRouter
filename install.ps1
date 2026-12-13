# Magnum Opus Router — One-Line Installer (Windows PowerShell)
# Installs a portable Node.js LTS runtime if Node >= 18 is missing,
# downloads magnum-opus-router.mjs, and launches it immediately.
$ErrorActionPreference = 'Stop'

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch {}

$RepoRaw = "https://raw.githubusercontent.com/magnumopuscloud-eng/MagnumOpusRouter/main"
$RouterUrl = "$RepoRaw/magnum-opus-router.mjs"
$DefaultNodeVersion = "v26.14.0"

$BaseLocal = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { Join-Path $HOME "AppData\Local" }
$AppDir = Join-Path $BaseLocal "MagnumOpus"
$NodeDir = Join-Path $AppDir "node"
$RouterPath = Join-Path $AppDir "magnum-opus-router.mjs"

Write-Host ""
Write-Host "Magnum Opus Router — One-Line Setup"

function Get-NodeMajor([string]$ExePath) {
  try {
    $VerOut = (& $ExePath -v 2>$null | Out-String).Trim()
    if ($VerOut -match '^v(\d+)\.') {
      return [int]$Matches[1]
    }
  } catch {}
  return 0
}

$NodeExe = $null

$SysNodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($SysNodeCmd -and $SysNodeCmd.Source) {
  if ((Get-NodeMajor $SysNodeCmd.Source) -ge 18) {
    $NodeExe = $SysNodeCmd.Source
  }
}

$LocalNodeExe = Join-Path $NodeDir "node.exe"
if (-not $NodeExe -and (Test-Path $LocalNodeExe)) {
  if ((Get-NodeMajor $LocalNodeExe) -ge 18) {
    $NodeExe = $LocalNodeExe
  }
}

if (-not $NodeExe) {
  $Arch = "x64"
  try {
    if ([System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture -eq [System.Runtime.InteropServices.Architecture]::Arm64) {
      $Arch = "arm64"
    }
  } catch {
    if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64" -or $env:PROCESSOR_ARCHITEW6432 -eq "ARM64") {
      $Arch = "arm64"
    }
  }

  $NodeVer = $DefaultNodeVersion
  try {
    $IndexJson = Invoke-RestMethod -Uri "https://nodejs.org/dist/index.json" -UseBasicParsing -TimeoutSec 10
    $LtsEntry = $IndexJson | Where-Object { $_.lts -and $_.version -match '^v\d+\.\d+\.\d+$' } | Select-Object -First 1
    if ($LtsEntry -and $LtsEntry.version) {
      $NodeVer = $LtsEntry.version
    }
  } catch {}

  $ZipName = "node-$NodeVer-win-$Arch.zip"
  $ZipUrl = "https://nodejs.org/dist/$NodeVer/$ZipName"
  $TempDir = Join-Path ([IO.Path]::GetTempPath()) ("magnum-opus-" + [Guid]::NewGuid().ToString("N"))
  $TempZip = Join-Path $TempDir $ZipName
  $TempExtract = Join-Path $TempDir "extract"

  try {
    New-Item -ItemType Directory -Path $TempExtract -Force | Out-Null
    New-Item -ItemType Directory -Path $AppDir -Force | Out-Null

    Write-Host "Installing portable Node.js $NodeVer (win-$Arch)..."
    Invoke-WebRequest -Uri $ZipUrl -OutFile $TempZip -UseBasicParsing
    Expand-Archive -Path $TempZip -DestinationPath $TempExtract -Force

    $ExtractedDir = Join-Path $TempExtract "node-$NodeVer-win-$Arch"
    if (-not (Test-Path (Join-Path $ExtractedDir "node.exe"))) {
      throw "Downloaded Node.js zip did not contain node.exe."
    }

    if (Test-Path $NodeDir) {
      Remove-Item -Path $NodeDir -Recurse -Force
    }
    Move-Item -Path $ExtractedDir -Destination $NodeDir -Force
  } finally {
    if (Test-Path $TempDir) {
      Remove-Item -Path $TempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
  }

  $NodeExe = Join-Path $NodeDir "node.exe"
  $env:PATH = "$NodeDir;$env:PATH"

  try {
    $UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if ($null -eq $UserPath) { $UserPath = "" }
    $Parts = $UserPath -split ';' | Where-Object { $_ -ne '' }
    if ($Parts -notcontains $NodeDir) {
      $NewUserPath = if ($UserPath) { "$NodeDir;$UserPath" } else { $NodeDir }
      [Environment]::SetEnvironmentVariable("Path", $NewUserPath, "User")
    }
  } catch {}

  Write-Host "Portable Node.js ready at $NodeExe"
}

New-Item -ItemType Directory -Path $AppDir -Force | Out-Null
Write-Host "Downloading magnum-opus-router.mjs..."

$RouterTmp = "$RouterPath.tmp"
Invoke-WebRequest -Uri $RouterUrl -OutFile $RouterTmp -UseBasicParsing

$FirstLine = Get-Content -Path $RouterTmp -TotalCount 1
if (-not ($FirstLine -match 'node')) {
  Remove-Item -Path $RouterTmp -Force -ErrorAction SilentlyContinue
  throw "Downloaded file from GitHub was not a valid Node.js script."
}

Move-Item -Path $RouterTmp -Destination $RouterPath -Force

$CmdShim = Join-Path $AppDir "magnum-opus.cmd"
Set-Content -Path $CmdShim -Value "@echo off`r`n`"$NodeExe`" `"$RouterPath`" %*`r`n" -Encoding ASCII

Write-Host "Saved to $RouterPath"
Write-Host "Starting Magnum Opus Router..."
Write-Host ""

& $NodeExe $RouterPath
