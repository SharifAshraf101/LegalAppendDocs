# Builds the app icon (scripts/app.ico) from scripts/app-icon.png and creates a
# desktop shortcut that opens the app as a standalone window. Run again after
# replacing app-icon.png, or if the project folder is moved.
# ASCII only: Windows PowerShell 5.1 misreads UTF-8 scripts without a BOM.
param([string]$Desktop = [Environment]::GetFolderPath('Desktop'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# In the packaged folder this script sits in the root, next to server.js;
# in the project it sits in scripts/, one level below the root.
$root = if (Test-Path (Join-Path $PSScriptRoot 'server.js')) { $PSScriptRoot } else { Split-Path -Parent $PSScriptRoot }
$ico = Join-Path $PSScriptRoot 'app.ico'
$picture = Join-Path $PSScriptRoot 'app-icon.png'

# The packaged folder ships a ready app.ico and no source picture
if (Test-Path $picture) {
$source = [System.Drawing.Bitmap]::FromFile($picture)

# --- trim the transparent margin so the picture fills the icon ---
$step = 4
$minX = $source.Width; $minY = $source.Height; $maxX = 0; $maxY = 0
for ($y = 0; $y -lt $source.Height; $y += $step) {
  for ($x = 0; $x -lt $source.Width; $x += $step) {
    if ($source.GetPixel($x, $y).A -gt 16) {
      if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }
      if ($y -lt $minY) { $minY = $y }; if ($y -gt $maxY) { $maxY = $y }
    }
  }
}
$w = $maxX - $minX + $step; $h = $maxY - $minY + $step
$side = [Math]::Max($w, $h)

# --- one PNG per size, packed into a single .ico ---
$sizes = 256, 128, 64, 48, 32, 24, 16
$images = foreach ($size in $sizes) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'; $g.SmoothingMode = 'HighQuality'
  $scale = $size / $side
  $dest = New-Object System.Drawing.RectangleF (($side - $w) / 2 * $scale), (($side - $h) / 2 * $scale), ($w * $scale), ($h * $scale)
  $from = New-Object System.Drawing.RectangleF $minX, $minY, $w, $h
  $g.DrawImage($source, $dest, $from, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  $png = New-Object System.IO.MemoryStream
  $bmp.Save($png, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  , $png.ToArray()
}
$source.Dispose()

$out = New-Object System.IO.BinaryWriter ([System.IO.File]::Create($ico))
$out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $dim = [byte]($sizes[$i] % 256)   # 256 is stored as 0
  $out.Write($dim); $out.Write($dim); $out.Write([byte]0); $out.Write([byte]0)
  $out.Write([uint16]1); $out.Write([uint16]32)
  $out.Write([uint32]$images[$i].Length); $out.Write([uint32]$offset)
  $offset += $images[$i].Length
}
foreach ($image in $images) { $out.Write([byte[]]$image) }
$out.Close()
}

# --- shortcut; the name is the Hebrew word for "annexes" ---
$name = -join ([char[]](0x05E0, 0x05E1, 0x05E4, 0x05D7, 0x05D9, 0x05DD))
$lnk = Join-Path $Desktop "$name.lnk"

$shell = New-Object -ComObject WScript.Shell
$s = $shell.CreateShortcut($lnk)
$s.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$s.Arguments = '"' + (Join-Path $PSScriptRoot 'app.vbs') + '"'
$s.WorkingDirectory = $root
$s.IconLocation = "$ico,0"
$s.Description = 'Legal annexes'
$s.Save()

Write-Output "Shortcut: $lnk"
