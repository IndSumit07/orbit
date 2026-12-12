Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path 'assets' | Out-Null
function New-OrbitPng([int]$size) {
  $bmp = [Drawing.Bitmap]::new($size,$size)
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.ScaleTransform(($size / 256.0),($size / 256.0))
  $g.FillEllipse([Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(255,31,30,41)),5,5,246,246)
  $g.TranslateTransform(128,128)
  $g.RotateTransform(-36)
  $pen = [Drawing.Pen]::new([Drawing.Color]::FromArgb(255,243,239,255),11)
  $g.DrawEllipse($pen,-91,-37,182,74)
  $g.RotateTransform(75)
  $g.DrawEllipse($pen,-77,-51,154,102)
  $g.FillEllipse([Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(255,188,161,255)),48,-48,25,25)
  $s = [IO.MemoryStream]::new()
  $bmp.Save($s,[Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  return ,$s.ToArray()
}
$sizes=@(16,24,32,48,64,128,256)
$images=@{}
foreach($size in $sizes){$images[$size]=New-OrbitPng $size}
[IO.File]::WriteAllBytes((Join-Path $PWD 'assets/orbit.png'),$images[256])
$stream=[IO.File]::Create((Join-Path $PWD 'assets/orbit.ico'))
$w=[IO.BinaryWriter]::new($stream)
$w.Write([uint16]0)
$w.Write([uint16]1)
$w.Write([uint16]$sizes.Count)
$offset=6+16*$sizes.Count
foreach($size in $sizes){
  $w.Write([byte]($size % 256))
  $w.Write([byte]($size % 256))
  $w.Write([uint16]0)
  $w.Write([uint16]1)
  $w.Write([uint16]32)
  $w.Write([uint32]$images[$size].Length)
  $w.Write([uint32]$offset)
  $offset+=$images[$size].Length
}
foreach($size in $sizes){$w.Write([byte[]]$images[$size])}
$w.Dispose()
