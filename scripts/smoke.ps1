# Send one order per language to a running Sauda llama-server and assert that
# each reply is a schema-shaped JSON object. Windows counterpart of smoke.sh.
#
# Usage (PowerShell, from the repo root):
#   .\scripts\smoke.ps1
#   .\scripts\smoke.ps1 -BaseUrl http://127.0.0.1:8080
param(
  [string]$BaseUrl = "http://127.0.0.1:8080"
)

$system = 'You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. null for missing fields. Never invent values.'
$keys = @("lang", "buyer_country", "variety", "grade", "quantity", "unit",
          "destination_port", "incoterm", "deadline", "payment", "original_message")

try {
  Invoke-WebRequest -UseBasicParsing "$BaseUrl/health" -TimeoutSec 5 | Out-Null
} catch {
  Write-Host "No llama-server at $BaseUrl." -ForegroundColor Red
  Write-Host "Start it first: .\scripts\run_laptop.ps1 -Model Qwen3.5-0.8B.Q4_K_M.gguf"
  exit 1
}

$orders = [ordered]@{
  ru = @{ lang = "roman-urdu"; text = "salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC" }
  ur = @{ lang = "urdu";       text = "اسلام علیکم، مجھے 1000 بوری KSK-133 چاہیے، EXW، 20 فروری سے پہلے، جاز کیش" }
  zh = @{ lang = "zh";         text = "老板你好，需要IRRI-6，2个集装箱，25%碎米，CIF上海，1月10号前，信用证，谢谢" }
  es = @{ lang = "es";         text = "Hola, necesito 25 toneladas de Super Basmati, FOB Valencia, para el 15 de diciembre, pago LC" }
}

Write-Host "Sauda smoke test against $BaseUrl"
$failures = 0

foreach ($name in $orders.Keys) {
  $order = $orders[$name]
  $body = @{
    model = "sauda"
    messages = @(
      @{ role = "system"; content = $system },
      @{ role = "user"; content = $order.text }
    )
    temperature = 0.2
    max_tokens = 400
    chat_template_kwargs = @{ enable_thinking = $false }
  } | ConvertTo-Json -Depth 8

  try {
    # Windows PowerShell 5.1 otherwise sends the JSON body in the legacy
    # ANSI encoding, which turns Urdu/Chinese into "?" before the model sees it.
    $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($body)
    $response = Invoke-RestMethod -Method Post -Uri "$BaseUrl/v1/chat/completions" `
      -ContentType "application/json; charset=utf-8" -Body $bodyBytes -TimeoutSec 120
    $content = $response.choices[0].message.content
    $parsed = $content | ConvertFrom-Json

    $problems = @()
    $actualKeys = @($parsed.PSObject.Properties.Name)
    if (($actualKeys -join ",") -ne ($keys -join ",")) { $problems += "keys: $($actualKeys -join ',')" }
    if ($parsed.lang -ne $order.lang) { $problems += "lang: $($parsed.lang) != $($order.lang)" }
    if ([string]::IsNullOrEmpty($parsed.original_message)) { $problems += "original_message is empty" }

    $rate = $response.timings.predicted_per_second
    $rateText = if ($rate) { "{0:N1} tok/s" -f $rate } else { "rate n/a" }

    if ($problems.Count -gt 0) {
      $failures++
      Write-Host "FAIL $name : $($problems -join '; ')" -ForegroundColor Red
    } else {
      Write-Host ("OK   {0}: {1} · {2} · {3} {4} · {5}" -f `
        $name, $parsed.lang, $parsed.variety, $parsed.quantity, $parsed.unit, $rateText) -ForegroundColor Green
    }
  } catch {
    $failures++
    Write-Host "FAIL $name : $($_.Exception.Message)" -ForegroundColor Red
  }
}

if ($failures -gt 0) {
  Write-Host "`n$failures of $($orders.Count) orders failed." -ForegroundColor Red
  exit 1
}
Write-Host "`n4/4 valid JSON." -ForegroundColor Green
