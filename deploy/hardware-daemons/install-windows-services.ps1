<#
.SYNOPSIS
  Installs Panoptesh Edge LAN Hardware Daemon and Front-Desk Station USB Bridge
  as Windows Services using NSSM (preferred) or native sc.exe.

.DESCRIPTION
  Configures mandatory mTLS certificate paths:
    - PANOPTESH_DAEMON_TLS_KEY_PATH
    - PANOPTESH_DAEMON_TLS_CERT_PATH
    - PANOPTESH_DAEMON_TLS_CA_PATH
  along with DATABASE_URL, PANOPTESH_TENANT_UUID, and PANOPTESH_HARDWARE_SERVICE_TOKEN.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$InstallRoot = "C:\Program Files\Panoptesh",

  [Parameter(Mandatory = $true)]
  [string]$DatabaseUrl,

  [Parameter(Mandatory = $true)]
  [string]$TenantUuid,

  [Parameter(Mandatory = $true)]
  [string]$HardwareServiceToken,

  [Parameter(Mandatory = $true)]
  [string]$CertDir = "C:\ProgramData\Panoptesh\certs",

  [string]$StationCode = "FO_RECEPTION_DESK_01",
  [string]$NodeExe = "C:\Program Files\nodejs\node.exe",
  [string]$NssmExe = "C:\Program Files\nssm\win64\nssm.exe",
  [int]$EdgeLanPort = 8443,
  [int]$StationUsbPort = 8444
)

$ErrorActionPreference = "Stop"

# Enforce shared primary / Neon PostgreSQL topology with TLS (O-P2-14) and least-privilege hw_daemon role (O-P1-6):
# Reject loopback DATABASE_URLs so hardware_device_registry never split-brains from the primary DB,
# and reject privileged app_user/migrator/postgres credentials on workstation hardware daemons.
if ($DatabaseUrl -match '(?i)@(127\.0\.0\.1|localhost)(:|/)') {
  throw "DATABASE_URL must point to the property's shared primary PostgreSQL or Neon Cloud instance (not 127.0.0.1/localhost) so hardware_device_registry and God-View alarms never split-brain."
}
if ($DatabaseUrl -notmatch '(?i)sslmode=require') {
  throw "DATABASE_URL must enforce TLS via sslmode=require for shared primary / Neon PostgreSQL connectivity."
}
if ($DatabaseUrl -match '(?i)://(app_user|migrator|postgres|neondb_owner):') {
  throw "DATABASE_URL for hardware daemons MUST use a dedicated login user provisioned with 'CREATE USER <hw_user> WITH LOGIN PASSWORD ... IN ROLE hw_daemon;' — never app_user, migrator, or superuser credentials."
}

$EdgeLanEntry = Join-Path $InstallRoot "apps\edge-lan-hardware-service\dist\daemon-main.js"
$StationUsbEntry = Join-Path $InstallRoot "apps\station-usb-bridge\dist\daemon-main.js"

foreach ($requiredPath in @($NodeExe, $EdgeLanEntry, $StationUsbEntry)) {
  if (-not (Test-Path $requiredPath)) {
    throw "Required binary or daemon entrypoint not found: $requiredPath"
  }
}

$EdgeEnv = @(
  "NODE_ENV=production",
  "DATABASE_URL=$DatabaseUrl",
  "PANOPTESH_TENANT_UUID=$TenantUuid",
  "PANOPTESH_EDGE_LAN_HOST=0.0.0.0",
  "PANOPTESH_EDGE_LAN_PORT=$EdgeLanPort",
  "PANOPTESH_HARDWARE_SERVICE_TOKEN=$HardwareServiceToken",
  "PANOPTESH_DAEMON_TLS_KEY_PATH=$(Join-Path $CertDir 'edge-lan.key')",
  "PANOPTESH_DAEMON_TLS_CERT_PATH=$(Join-Path $CertDir 'edge-lan.crt')",
  "PANOPTESH_DAEMON_TLS_CA_PATH=$(Join-Path $CertDir 'panoptesh-ca.crt')",
  "PANOPTESH_HEARTBEAT_INTERVAL_MS=30000"
)

$StationEnv = @(
  "NODE_ENV=production",
  "DATABASE_URL=$DatabaseUrl",
  "PANOPTESH_TENANT_UUID=$TenantUuid",
  "PANOPTESH_STATION_CODE=$StationCode",
  "PANOPTESH_USB_BRIDGE_HOST=127.0.0.1",
  "PANOPTESH_USB_BRIDGE_PORT=$StationUsbPort",
  "PANOPTESH_HARDWARE_SERVICE_TOKEN=$HardwareServiceToken",
  "PANOPTESH_DAEMON_TLS_KEY_PATH=$(Join-Path $CertDir 'station-usb.key')",
  "PANOPTESH_DAEMON_TLS_CERT_PATH=$(Join-Path $CertDir 'station-usb.crt')",
  "PANOPTESH_DAEMON_TLS_CA_PATH=$(Join-Path $CertDir 'panoptesh-ca.crt')",
  "PANOPTESH_HEARTBEAT_INTERVAL_MS=30000"
)

function Install-PanopteshService {
  param(
    [string]$ServiceName,
    [string]$DisplayName,
    [string]$EntryScript,
    [string[]]$EnvPairs
  )

  if (Test-Path $NssmExe) {
    Write-Host "Installing Windows service '$ServiceName' via NSSM..."
    & $NssmExe install $ServiceName $NodeExe "`"$EntryScript`""
    & $NssmExe set $ServiceName DisplayName $DisplayName
    & $NssmExe set $ServiceName Start SERVICE_AUTO_START
    & $NssmExe set $ServiceName AppExit Default Restart
    & $NssmExe set $ServiceName AppRestartDelay 5000
    & $NssmExe set $ServiceName AppEnvironmentExtra ($EnvPairs -join "`r`n")
    & $NssmExe start $ServiceName
  } else {
    Write-Warning "NSSM not found at $NssmExe; falling back to sc.exe (ensure system env vars are set in Machine scope)."
    foreach ($pair in $EnvPairs) {
      $parts = $pair -split "=", 2
      [System.Environment]::SetEnvironmentVariable($parts[0], $parts[1], "Machine")
    }
    $binPath = "`"$NodeExe`" `"$EntryScript`""
    & sc.exe create $ServiceName binPath= $binPath start= auto DisplayName= "`"$DisplayName`""
    & sc.exe failure $ServiceName reset= 86400 actions= restart/5000/restart/10000/restart/30000
    & sc.exe start $ServiceName
  }
}

Install-PanopteshService `
  -ServiceName "PanopteshEdgeLanDaemon" `
  -DisplayName "Panoptesh Edge LAN Hardware Daemon" `
  -EntryScript $EdgeLanEntry `
  -EnvPairs $EdgeEnv

Install-PanopteshService `
  -ServiceName "PanopteshStationUsbBridge" `
  -DisplayName "Panoptesh Front-Desk Station USB Bridge" `
  -EntryScript $StationUsbEntry `
  -EnvPairs $StationEnv

Write-Host "Panoptesh hardware daemons installed and started successfully."
