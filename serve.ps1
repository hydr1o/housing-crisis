# Serves the prebuilt site in dist on localhost and opens it in the default browser.
# start.bat falls back to this when Node.js is missing or too old.
param(
  [string]$Root = (Join-Path $PSScriptRoot 'dist'),
  [int]$Port = 5173,
  [switch]$NoOpen
)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path $Root).Path.TrimEnd('\')

$types = @{
  '.html' = 'text/html; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'
  '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.csv' = 'text/csv; charset=utf-8'
  '.txt' = 'text/plain; charset=utf-8'
  '.svg' = 'image/svg+xml'
  '.png' = 'image/png'
  '.jpg' = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.gif' = 'image/gif'
  '.ico' = 'image/x-icon'
  '.woff' = 'font/woff'
  '.woff2' = 'font/woff2'
  '.ttf' = 'font/ttf'
  '.wasm' = 'application/wasm'
  '.map' = 'application/json'
}

# take the first free port from $Port upwards
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  $try = New-Object System.Net.HttpListener
  $try.Prefixes.Add("http://localhost:$p/")
  try { $try.Start(); $listener = $try; break } catch { $try.Close() }
}
if (-not $listener) { throw "No free port between $Port and $($Port + 19)" }

$url = "http://localhost:$p/"
Write-Host "Serving $Root at $url"
Write-Host 'Close this window or press Ctrl+C to stop it.'
if (-not $NoOpen) { Start-Process $url }

try {
  while ($listener.IsListening) {
    # wait in short steps so Ctrl+C can stop the loop
    $task = $listener.GetContextAsync()
    while (-not $task.AsyncWaitHandle.WaitOne(250)) { }
    $ctx = $task.GetAwaiter().GetResult()
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
      if ($rel -eq '' -or $rel.EndsWith('/')) { $rel += 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $Root $rel))
      if (-not $file.StartsWith("$Root\", 'OrdinalIgnoreCase')) { $file = $null }
      elseif (-not [IO.File]::Exists($file) -and [IO.File]::Exists("$file.html")) { $file = "$file.html" }
      if ($file -and [IO.File]::Exists($file)) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $type = $types[[IO.Path]::GetExtension($file).ToLower()]
        $res.ContentType = if ($type) { $type } else { 'application/octet-stream' }
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $res.StatusCode = 404
      }
    } catch {
      try { $res.StatusCode = 500 } catch { }
    } finally {
      try { $res.Close() } catch { }
    }
  }
} finally {
  $listener.Stop()
}
