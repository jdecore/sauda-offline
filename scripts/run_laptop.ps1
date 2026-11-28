# Run the Sauda GGUF on Windows with llama.cpp.
#
# Usage (PowerShell, from the repo root):
#   .\scripts\run_laptop.ps1
#   .\scripts\run_laptop.ps1 -Model models\Qwen3.5-0.8B.Q4_K_M.gguf -Port 8080
#
# Requires llama-server.exe on PATH. Download the Windows release zip from
# https://github.com/ggml-org/llama.cpp/releases (...bin-win-cpu-x64.zip or a
# CUDA/Vulkan build) and add its folder to PATH.
param(
  [string]$Model = "Qwen3.5-0.8B.Q4_K_M.gguf",
  [int]$Port = 8080,
  [string]$HostAddress = "0.0.0.0",
  [int]$Ctx = 2048,
  # 0 for the CPU build (measured: ~49 tok/s generation). Set 99 only with a GPU
  # build and enough VRAM.
  [int]$Ngl = 0
)

$serverPath = (Get-Command llama-server -ErrorAction SilentlyContinue).Source
if (-not $serverPath) {
  # Local CPU build downloaded by the agent (gitignored).
  $local = Join-Path $PSScriptRoot "..\tools\llama-b12823\llama-server.exe"
  if (Test-Path $local) { $serverPath = (Resolve-Path $local).Path }
}
if (-not $serverPath) {
  Write-Host "llama-server.exe was not found on PATH or in tools\llama-b12823." -ForegroundColor Red
  Write-Host "Download the Windows release zip from github.com/ggml-org/llama.cpp/releases"
  Write-Host "and add its folder to PATH, or extract it to tools\llama-b12823."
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

# Windows PowerShell 5.1 mangles quotes in a native argument, so the JSON goes
# through llama.cpp's documented env var instead of --chat-template-kwargs.
$env:LLAMA_ARG_CHAT_TEMPLATE_KWARGS = '{"enable_thinking":false}'

& $serverPath `
  -m $Model `
  --host $HostAddress `
  --port $Port `
  --ctx-size $Ctx `
  --n-gpu-layers $Ngl `
  --jinja `
  --cors-origins "*"
