# Compact Docker Desktop's WSL data disk (D:\DockerDesktopWSL\disk\docker_data.vhdx) to give back
# the space its deleted data still occupies. Self-elevates (UAC prompt), quits Docker Desktop,
# shuts WSL down, compacts the disk with diskpart (attach read-only -> compact -> detach), restarts
# Docker Desktop and logs D: free space before/after to D:\Tools\tmp\compact-docker-disk.log.
# No data is deleted. Never use Docker Desktop's "Clean / Purge data" for this.
#
# Run:  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\compact-docker-disk.ps1
# Note: quitting Docker Desktop stops every running container on this machine (all projects).
#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
$Vhdx = 'D:\DockerDesktopWSL\disk\docker_data.vhdx'
$LogDir = 'D:\Tools\tmp'
$Log = Join-Path $LogDir 'compact-docker-disk.log'
$DockerExe = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'

$identity = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $identity.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  # Re-launch elevated (UAC); this non-elevated process ends here.
  Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`""
  )
  exit 0
}

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
Start-Transcript -Path $Log -Append | Out-Null
function FreeGB { [math]::Round((Get-PSDrive -Name D).Free / 1GB, 1) }
function SizeGB($p) { [math]::Round((Get-Item $p).Length / 1GB, 1) }

try {
  if (-not (Test-Path $Vhdx)) { throw "Not found: $Vhdx" }
  $freeBefore = FreeGB
  $sizeBefore = SizeGB $Vhdx
  Write-Output "$(Get-Date -Format s) start: D: free $freeBefore GB, docker_data.vhdx $sizeBefore GB"

  # 1. Quit Docker Desktop (graceful CLI first, then its processes).
  try { & docker desktop stop 2>$null | Out-Null } catch { }
  Get-Process -Name 'Docker Desktop', 'com.docker.backend', 'com.docker.build' -ErrorAction SilentlyContinue |
    Stop-Process -Force -ErrorAction SilentlyContinue
  # 2. Stop WSL so nothing holds the disk.
  wsl.exe --shutdown
  Start-Sleep -Seconds 8

  # 3. Compact with diskpart: attach read-only, compact, detach.
  $script = Join-Path $LogDir 'diskpart-compact.txt'
  @(
    "select vdisk file=`"$Vhdx`"",
    'attach vdisk readonly',
    'compact vdisk',
    'detach vdisk',
    'exit'
  ) | Set-Content -Path $script -Encoding ascii
  diskpart.exe /s $script
  if ($LASTEXITCODE -ne 0) {
    Write-Output "diskpart exit code $LASTEXITCODE; making sure the disk is detached"
    @("select vdisk file=`"$Vhdx`"", 'detach vdisk', 'exit') | Set-Content -Path $script -Encoding ascii
    diskpart.exe /s $script | Out-Null
  }
  Remove-Item $script -ErrorAction SilentlyContinue

  $freeAfter = FreeGB
  $sizeAfter = SizeGB $Vhdx
  Write-Output "$(Get-Date -Format s) done: D: free $freeBefore GB -> $freeAfter GB; docker_data.vhdx $sizeBefore GB -> $sizeAfter GB"
}
catch {
  Write-Output "$(Get-Date -Format s) FAILED: $($_.Exception.Message)"
}
finally {
  # 4. Restart Docker Desktop in any case.
  if (Test-Path $DockerExe) { Start-Process -FilePath $DockerExe }
  Stop-Transcript | Out-Null
}
