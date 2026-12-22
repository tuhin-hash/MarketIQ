<#
.SYNOPSIS
    Bootstraps and manages an isolated local PostgreSQL 14 cluster for MarketIQ development.
    Reads configuration from D:\DeltaX\.env so no credentials are hardcoded in source control.
.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\database\init_local_pg.ps1 -Action start
    powershell -ExecutionPolicy Bypass -File .\database\init_local_pg.ps1 -Action stop
    powershell -ExecutionPolicy Bypass -File .\database\init_local_pg.ps1 -Action status
#>
param(
    [ValidateSet("start", "stop", "status")]
    [string]$Action = "start"
)

$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$EnvFile = Join-Path $RepoRoot ".env"
$PgData = Join-Path $RepoRoot ".pgdata"
$PgLogDir = Join-Path $RepoRoot "pg_logs"
$PgLog = Join-Path $PgLogDir "postgres.log"

$PgBinCandidates = @(
    "C:\Program Files\PostgreSQL\14\bin",
    "C:\Program Files\PostgreSQL\16\bin",
    "C:\Program Files\PostgreSQL\15\bin",
    "C:\Program Files\PostgreSQL\13\bin"
)
$PgBin = $PgBinCandidates | Where-Object { Test-Path (Join-Path $_ "initdb.exe") } | Select-Object -First 1
if (-not $PgBin) {
    throw "PostgreSQL binaries (initdb.exe / pg_ctl.exe) not found. Install PostgreSQL or use docker-compose.yml."
}

$EnvMap = @{}
if (Test-Path $EnvFile) {
    Get-Content $EnvFile | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $idx = $line.IndexOf("=")
            $key = $line.Substring(0, $idx).Trim()
            $val = $line.Substring($idx + 1).Trim()
            $EnvMap[$key] = $val
        }
    }
}

$PgPort = if ($EnvMap.ContainsKey("POSTGRES_PORT")) { $EnvMap["POSTGRES_PORT"] } else { "5435" }
$PgDb = if ($EnvMap.ContainsKey("POSTGRES_DB")) { $EnvMap["POSTGRES_DB"] } else { "marketiq_db" }
$PgUser = if ($EnvMap.ContainsKey("POSTGRES_USER")) { $EnvMap["POSTGRES_USER"] } else { "marketiq_user" }
$PgPassword = if ($EnvMap.ContainsKey("POSTGRES_PASSWORD")) { $EnvMap["POSTGRES_PASSWORD"] } else { "" }

$PgCtl = Join-Path $PgBin "pg_ctl.exe"
$InitDb = Join-Path $PgBin "initdb.exe"
$Psql = Join-Path $PgBin "psql.exe"

if ($Action -eq "status") {
    if (Test-Path (Join-Path $PgData "PG_VERSION")) {
        & $PgCtl -D $PgData status
    } else {
        Write-Host "Local cluster is not initialized at $PgData"
    }
    exit 0
}

if ($Action -eq "stop") {
    if (Test-Path (Join-Path $PgData "postmaster.pid")) {
        & $PgCtl -D $PgData stop -m fast
    } else {
        Write-Host "Local cluster is not running."
    }
    exit 0
}

if (-not $PgPassword) {
    throw "POSTGRES_PASSWORD is required in $EnvFile before initializing the local cluster."
}

New-Item -ItemType Directory -Force -Path $PgLogDir | Out-Null

$JustInitialized = $false
if (-not (Test-Path (Join-Path $PgData "PG_VERSION"))) {
    Write-Host "Initializing isolated PostgreSQL cluster at $PgData ..."
    $PwFile = [System.IO.Path]::GetTempFileName()
    try {
        Set-Content -Path $PwFile -Value $PgPassword -NoNewline -Encoding ASCII
        & $InitDb -D $PgData -U $PgUser --pwfile=$PwFile -E UTF8 --auth=scram-sha-256 --locale=C
        if ($LASTEXITCODE -ne 0) {
            throw "initdb failed with exit code $LASTEXITCODE"
        }
    } finally {
        Remove-Item -Path $PwFile -Force -ErrorAction SilentlyContinue
    }

    $PgConf = Join-Path $PgData "postgresql.conf"
    Add-Content -Path $PgConf -Value "`n# MarketIQ local dev settings`nlisten_addresses = '127.0.0.1'`nport = $PgPort`n"
    $JustInitialized = $true
}

$IsRunning = $false
if (Test-Path (Join-Path $PgData "postmaster.pid")) {
    & $PgCtl -D $PgData status | Out-Null
    if ($LASTEXITCODE -eq 0) {
        $IsRunning = $true
    }
}

if (-not $IsRunning) {
    Write-Host "Starting MarketIQ PostgreSQL cluster on 127.0.0.1:$PgPort ..."
    & $PgCtl -D $PgData -l $PgLog -o "-p $PgPort" -w start
    if ($LASTEXITCODE -ne 0) {
        throw "pg_ctl start failed. Check $PgLog"
    }
}

$env:PGPASSWORD = $PgPassword
try {
    $DbExists = & $Psql -h 127.0.0.1 -p $PgPort -U $PgUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$PgDb';"
    if ("$DbExists".Trim() -ne "1") {
        Write-Host "Creating database $PgDb ..."
        & $Psql -h 127.0.0.1 -p $PgPort -U $PgUser -d postgres -c "CREATE DATABASE $PgDb;"
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to create database $PgDb"
        }
    }
    $TestDbExists = & $Psql -h 127.0.0.1 -p $PgPort -U $PgUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'marketiq_test_db';"
    if ("$TestDbExists".Trim() -ne "1") {
        Write-Host "Creating test database marketiq_test_db ..."
        & $Psql -h 127.0.0.1 -p $PgPort -U $PgUser -d postgres -c "CREATE DATABASE marketiq_test_db;"
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to create database marketiq_test_db"
        }
    }
    Write-Host "PostgreSQL is ready on 127.0.0.1:$PgPort (db: $PgDb, test db: marketiq_test_db)."
} finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
