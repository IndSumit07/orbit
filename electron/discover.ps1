$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
$sh = New-Object -ComObject WScript.Shell
$packages = @{}
Get-AppxPackage | ForEach-Object { $packages[$_.PackageFamilyName] = $_ }
function Get-PackagedIcon($appId) {
  $parts = $appId.Split('!')
  $pkg = $packages[$parts[0]]
  if (!$pkg) { return }
  try {
    $manifest = Get-AppxPackageManifest -Package $pkg.PackageFullName -ErrorAction Stop
    $application = @($manifest.Package.Applications.Application) | Where-Object { $_.Id -eq $parts[1] } | Select-Object -First 1
    $relative = $application.VisualElements.Square44x44Logo
    if (!$relative) { return }
    $candidate = Join-Path $pkg.InstallLocation $relative
    if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
    $dir = Split-Path -Parent $candidate
    $stem = [IO.Path]::GetFileNameWithoutExtension($candidate)
    $files = @(Get-ChildItem -LiteralPath $dir -Filter "$stem.*.png" -File)
    $preferred = $files | Where-Object { $_.Name -match 'targetsize-(32|44)(_|[.])|scale-100' } | Select-Object -First 1
    if ($preferred) { return $preferred.FullName }
    return ($files | Select-Object -First 1).FullName
  } catch { return }
}
$roots = @('DesktopDirectory','CommonDesktopDirectory','Programs','CommonPrograms') | ForEach-Object { [Environment]::GetFolderPath($_) } | Where-Object { $_ } | Select-Object -Unique
$found = @(
  foreach ($root in $roots) {
    foreach ($file in (Get-ChildItem -LiteralPath $root -Filter '*.lnk' -Recurse -File)) {
      try {
        $s = $sh.CreateShortcut($file.FullName)
        if (!$s.TargetPath -or !$s.TargetPath.EndsWith('.exe',[StringComparison]::OrdinalIgnoreCase)) { continue }
        if (!(Test-Path -LiteralPath $s.TargetPath -PathType Leaf)) { continue }
        [pscustomobject]@{
          name=$file.BaseName
          target=$file.FullName
          type='shortcut'
          resolved=$s.TargetPath
          logo=($s.IconLocation -replace ',\s*-?\d+$','').Trim('"')
          arguments=$s.Arguments
          added=$file.CreationTimeUtc.ToString('o')
        }
      } catch { continue }
    }
  }
  foreach ($a in (Get-StartApps)) {
    if ($a.AppID -match '^[\w.-]+_[\w]+![\w.-]+$') {
      [pscustomobject]@{ name=$a.Name; type='store'; target=$a.AppID; logo=(Get-PackagedIcon $a.AppID) }
    }
  }
)
ConvertTo-Json -Compress -Depth 3 -InputObject $found
