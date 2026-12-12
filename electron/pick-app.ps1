$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
public class OrbitOwner : System.Windows.Forms.IWin32Window {
  public System.IntPtr Handle { get; set; }
}
'@
$picker = New-Object System.Windows.Forms.OpenFileDialog
try {
  $picker.Title = 'Add desktop apps or shortcuts'
  $picker.Filter = 'Applications and shortcuts (*.exe, *.lnk)|*.exe;*.lnk'
  $picker.InitialDirectory = [Environment]::GetFolderPath('DesktopDirectory')
  $picker.Multiselect = $true
  # Preserve the app ID and browser profile held in a Windows shortcut.
  $picker.DereferenceLinks = $false
  $owner = New-Object OrbitOwner
  $owner.Handle = [IntPtr]([long]$env:ORBIT_OWNER)
  if ($picker.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
    ConvertTo-Json -Compress -InputObject @($picker.FileNames)
  }
} finally { $picker.Dispose() }
