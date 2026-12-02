# ══════════════════════════════════════════════════════════════════════════
# Frontend deploy: stop service, pull latest, install deps, build, restart,
# health-check. Stops immediately on any failure.
# Usage: open PowerShell in this folder on the server and run: .\deploy.ps1
# ══════════════════════════════════════════════════════════════════════════
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$serviceName = 'ClinicSaaSFrontend'
$healthUrl = 'http://localhost:4173'

function Step($msg) { Write-Host "`n== $msg ==" -ForegroundColor Cyan }

Step "Stopping service"
Stop-Service $serviceName -Force -ErrorAction SilentlyContinue

Step "Pulling latest code from main"
Set-Location $root
# ✅ git refuses to operate on a repo owned by a different Windows account
# than the one running it ("dubious ownership") - hits this folder whenever
# an account other than the one that originally cloned it (e.g. the CD
# runner's SYSTEM account vs. Qusai) runs git here. --add is a no-op if the
# entry already exists, so this is safe to run on every invocation.
git config --global --add safe.directory "$($root -replace '\\','/')"
git pull origin main
if ($LASTEXITCODE -ne 0) {
    Write-Host "`nGIT PULL FAILED - stopping here. The server likely still has uncommitted local changes (check 'git status'). Deploying now would silently rebuild the OLD code." -ForegroundColor Red
    exit 1
}
Write-Host "Now at commit: $(git rev-parse --short HEAD)" -ForegroundColor DarkGray

Step "Installing packages (if changed)"
# ✅ "npm install" can itself rewrite package-lock.json (platform/npm-version
# differences), leaving an uncommitted local diff that blocks the NEXT
# deploy's "git pull" - exactly what happened on 2026-12-02. "npm ci"
# installs strictly from the lockfile and never modifies it.
npm ci
if ($LASTEXITCODE -ne 0) {
    Write-Host "`nnpm ci FAILED - stopping here." -ForegroundColor Red
    exit 1
}

Step "Building"
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "`nBUILD FAILED - stopping here on purpose." -ForegroundColor Red
    exit 1
}

Step "Starting service"
Start-Service $serviceName
Start-Sleep -Seconds 2

Step "Health check"
try {
    $resp = Invoke-WebRequest -Uri $healthUrl -TimeoutSec 8 -UseBasicParsing
    Write-Host "OK - frontend is up (HTTP $($resp.StatusCode))" -ForegroundColor Green
} catch {
    Write-Host "FAILED - frontend did not respond at $healthUrl. Check it manually." -ForegroundColor Red
    exit 1
}
