
$ErrorActionPreference = "Stop"

# Project configuration
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$RpcUrl = "http://127.0.0.1:8545"
$ExpectedChainId = "0x7a69" # 31337

$RpcBody = @{
    jsonrpc = "2.0"
    method  = "eth_chainId"
    params  = @()
    id      = 1
} | ConvertTo-Json -Compress

# Check whether a Hardhat node is already running
function Get-LocalChainId {
    try {
        $response = Invoke-RestMethod `
            -Uri $RpcUrl `
            -Method Post `
            -ContentType "application/json" `
            -Body $RpcBody `
            -TimeoutSec 2

        return [string]$response.result
    }
    catch {
        return ""
    }
}

$CurrentChainId = Get-LocalChainId

if ($CurrentChainId -eq $ExpectedChainId) {
    Write-Host ""
    Write-Host "HoneyTrace blockchain is already running." -ForegroundColor Green
    Write-Host "Reusing the existing blockchain and deployment."
    Write-Host "No redeployment needed."
    exit 0
}

if ($CurrentChainId -ne "") {
    throw "Port 8545 is occupied by a different blockchain."
}

# Start Hardhat node in a separate PowerShell window
Write-Host ""
Write-Host "Starting HoneyTrace local blockchain..." -ForegroundColor Cyan

$EscapedRoot = $ProjectRoot.Replace("'", "''")
$NodeCommand = "Set-Location -LiteralPath '$EscapedRoot'; npm run chain"

$Arguments = "-NoExit -Command `"$NodeCommand`""

Start-Process -FilePath "powershell.exe" -ArgumentList $Arguments |
    Out-Null

# Wait until the blockchain is ready
Write-Host "Waiting for blockchain RPC..."

$Ready = $false

for ($i = 0; $i -lt 30; $i++) {

    if ((Get-LocalChainId) -eq $ExpectedChainId) {
        $Ready = $true
        break
    }

    Start-Sleep -Seconds 1
}

if (-not $Ready) {
    throw "Hardhat node did not start. Check the separate PowerShell window."
}

Write-Host "Blockchain is ready!" -ForegroundColor Green

# Deploy HoneyTrace to the fresh blockchain
Write-Host ""
Write-Host "Deploying HoneyTrace..." -ForegroundColor Cyan

Push-Location $ProjectRoot

try {
    npm run deploy:local:fresh

    if ($LASTEXITCODE -ne 0) {
        throw "HoneyTrace deployment failed."
    }
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "HoneyTrace is ready!" -ForegroundColor Green
Write-Host "RPC: $RpcUrl"
Write-Host "Chain ID: 31337"
Write-Host ""
