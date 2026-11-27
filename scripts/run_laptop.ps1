# Run the Sauda GGUF on Windows with llama.cpp.
#
# Usage (PowerShell, from the repo root):
#   .\scripts\run_laptop.ps1
#   .\scripts\run_laptop.ps1 -Model C:\models\sauda-q4_k_m.gguf -Port 8080
#
# Requires llama-server.exe on PATH. Download the Windows release zip from
# https://github.com/ggml-org/llama.cpp/releases (...bin-win-cpu-x64.zip or a
# CUDA/Vulkan build) and add its folder to PATH.
param(
  [string]$Model = "sauda-q4_k_m.gguf",
  [int]$Port = 8080,
  [string]$HostAddress = "0.0.0.0",
  [int]$Ctx = 2048,
  [int]$Ngl = 99
)

$server = Get-Command llama-server -ErrorAction SilentlyContinue
if (-not $server) {
  Write-Host "llama-server.exe was not found on PATH." -ForegroundColor Red
  Write-Host "Download the Windows release zip from github.com/ggml-org/llama.cpp/releases"
  Write-Host "and add its folder to PATH, then reopen PowerShell."
  exit 1
}
if (-not (Test-Path $Model)) {
  Write-Host "Model not found: $Model" -ForegroundColor Red
  Write-Host "Download the Q4_K_M GGUF from the Hugging Face repo first (Runbook D)."
  exit 1
}

Write-Host "Sauda - llama-server"
Write-Host "  model: $Model"
Write-Host "  http://127.0.0.1:$Port  (LAN: http://<this-pc-ip>:$Port)"
Write-Host "  thinking: disabled - context: $Ctx - GPU layers: $Ngl"
Write-Host "  CORS: * (the web app runs on another localhost port)"
Write-Host ""

# Single-quoted JSON so PowerShell passes it to llama-server unchanged.
$templateKwargs = '{"enable_thinking":false}'

& $server.Source `
  -m $Model `
  --host $HostAddress `
  --port $Port `
  --ctx-size $Ctx `
  --n-gpu-layers $Ngl `
  --jinja `
  --cors-origins "*" `
  --chat-template-kwargs $templateKwargs
