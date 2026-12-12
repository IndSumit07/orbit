$ErrorActionPreference = 'Stop'
$context = $env:ORBIT_FOCUS_INPUT | ConvertFrom-Json
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class OrbitWindow {
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr handle, int command);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr handle);
  [DllImport("shlwapi.dll", CharSet=CharSet.Unicode)]
  public static extern uint AssocQueryString(uint flags, uint query, string assoc, string verb, StringBuilder output, ref uint size);
}
'@
$protected = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$packageRoots = @()
foreach ($entry in $context.entries) {
  if ($entry.type -eq 'folder') { continue }
  if ($entry.type -eq 'store') {
    $family = $entry.target.Split('!')[0]
    $package = Get-AppxPackage | Where-Object PackageFamilyName -eq $family | Select-Object -First 1
    if (!$package) { return }
    $packageRoots += $package.InstallLocation
  } elseif ($entry.type -eq 'website' -or $entry.type -eq 'file') {
    $assoc = if ($entry.type -eq 'website') { ([Uri]$entry.target).Scheme } else { [IO.Path]::GetExtension($entry.target) }
    $buffer = [Text.StringBuilder]::new(4096)
    [uint32]$size = $buffer.Capacity
    $result = [OrbitWindow]::AssocQueryString(0,2,$assoc,'open',$buffer,[ref]$size)
    if ($result -ne 0 -or !$buffer.Length) { return }
    [void]$protected.Add($buffer.ToString())
  } else {
    if (!$entry.executable) { return }
    [void]$protected.Add($entry.executable)
  }
}
foreach ($proc in Get-Process) {
  try {
    if (!$proc.MainWindowHandle -or $proc.Id -eq $context.pid -or $proc.ProcessName -in @('explorer','ApplicationFrameHost','ShellExperienceHost','StartMenuExperienceHost','SearchHost','SystemSettings')) { continue }
    $image = $proc.Path
    if (!$image -or $protected.Contains($image) -or ![OrbitWindow]::IsWindowVisible($proc.MainWindowHandle)) { continue }
    if (@($packageRoots | Where-Object { $image.StartsWith($_ + '\',[StringComparison]::OrdinalIgnoreCase) }).Count) { continue }
    [void][OrbitWindow]::ShowWindowAsync($proc.MainWindowHandle,6)
  } catch { continue }
}
