$ErrorActionPreference = "Stop"
$root = "c:\Users\alfaz\Desktop\lead management All Data"
$cfExe = "$root\server\cloudflared.exe"
$cfLog = "$root\server\cloudflared.log"

Write-Host "1. Stopping old ports 4000 / 3001 if running..." -ForegroundColor Cyan
@(4000, 3001) | ForEach-Object {
  $c = Get-NetTCPConnection -LocalPort $_ -State Listen -ErrorAction SilentlyContinue
  if ($c) { Stop-Process -Id $c.OwningProcess -Force; Start-Sleep -Seconds 1 }
}

Write-Host "2. Starting Backend (port 4000) & Frontend (port 3001)..." -ForegroundColor Cyan
if (!(Test-Path "$root\leadpulse-theme-lab\.next\BUILD_ID")) {
  Write-Host "   Building Next.js frontend (.next missing)..." -ForegroundColor Yellow
  Push-Location "$root\leadpulse-theme-lab"; npm run build; Pop-Location
}
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\server'; node dist/server.js"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\leadpulse-theme-lab'; npx next start -p 3001"

Write-Host "3. Starting Cloudflare Tunnel -> http://127.0.0.1:4000 ..." -ForegroundColor Cyan
if (Test-Path $cfLog) { Remove-Item $cfLog -Force }
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\server'; .\cloudflared.exe tunnel --url http://127.0.0.1:4000 --protocol http2 --no-autoupdate 2>&1 | Tee-Object -FilePath '$cfLog'"

Write-Host "4. Waiting for live trycloudflare.com URL & syncing AiTeleMate tool..." -ForegroundColor Yellow
$tunnelUrl = $null
for ($i = 0; $i -lt 25; $i++) {
  Start-Sleep -Seconds 1
  if (Test-Path $cfLog) {
    $m = Select-String -Path $cfLog -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" | Select-Object -First 1
    if ($m) { $tunnelUrl = $m.Matches[0].Value; break }
  }
}

if (-not $tunnelUrl) {
  Write-Host "ERROR: Cloudflare URL did not appear in $cfLog" -ForegroundColor Red
  exit 1
}

$envLine = "SANDBOX_WEBHOOK_BASE_URL=$tunnelUrl"
$envPath = "$root\server\.env"
$envText = Get-Content $envPath -Raw
if ($envText -match "SANDBOX_WEBHOOK_BASE_URL=.*") {
  $envText = $envText -replace "SANDBOX_WEBHOOK_BASE_URL=.*", $envLine
} else {
  $envText += "`n$envLine"
}
Set-Content -Path $envPath -Value $envText -NoNewline

$apiKey = ((Get-Content $envPath | Select-String "^AITELEMATE_API_KEY=").Line -split "=", 2)[1].Trim()
$hdr = @{ Authorization = "Bearer $apiKey" }
$toolWebhook = "$tunnelUrl/api/v1/ai-telemate-sandbox/mid-call-whatsapp-tool"
Invoke-RestMethod -Uri "https://api.aitelemate.com/api/v1/tools/fa190817-db79-4343-aae5-2d993e368b76" -Method PUT -Headers $hdr -ContentType "application/json" -Body (@{ url = $toolWebhook } | ConvertTo-Json) | Out-Null
Invoke-RestMethod -Uri "https://api.aitelemate.com/api/v1/agents/1ca2554d-94a4-42ec-8e1f-a65cc7cb0a3b/publish" -Method POST -Headers $hdr | Out-Null

Write-Host ""
Write-Host "ALL READY! UI: http://localhost:3001 | Tunnel: $tunnelUrl" -ForegroundColor Green
Write-Host "AiTeleMate Mid-Call Tool synced to: $toolWebhook" -ForegroundColor Green
