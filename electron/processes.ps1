[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
@(Get-Process -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Path } catch {} } | Where-Object { $_ }) | ConvertTo-Json -Compress
