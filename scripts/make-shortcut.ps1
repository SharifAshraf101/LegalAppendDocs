# Creates the app icon and a desktop shortcut that opens the app as a
# standalone window. Run again if the project folder is moved.
# ASCII only: Windows PowerShell 5.1 misreads UTF-8 scripts without a BOM.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$ico = Join-Path $PSScriptRoot 'app.ico'

# --- icon: blue rounded tile with a white page and an annex tab ---
$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.Clear([System.Drawing.Color]::Transparent)

function New-RoundedRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

$blue = [System.Drawing.Color]::FromArgb(37, 99, 235)
$white = [System.Drawing.Brushes]::White
$g.FillPath((New-Object System.Drawing.SolidBrush $blue), (New-RoundedRect 8 8 240 240 52))
$g.FillPath($white, (New-RoundedRect 66 44 112 168 12))

$line = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(147, 178, 245))
foreach ($y in 76, 104, 132, 160) { $g.FillPath($line, (New-RoundedRect 84 $y 76 10 5)) }

# annex tab on the page edge
$tab = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(251, 191, 36))
$g.FillPath($tab, (New-RoundedRect 166 92 46 40 9))
$g.Dispose()

# .ico container holding one PNG image
$png = New-Object System.IO.MemoryStream
$bmp.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
$bytes = $png.ToArray()
$out = New-Object System.IO.BinaryWriter ([System.IO.File]::Create($ico))
$out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]1)
$out.Write([byte]0); $out.Write([byte]0); $out.Write([byte]0); $out.Write([byte]0)
$out.Write([uint16]1); $out.Write([uint16]32)
$out.Write([uint32]$bytes.Length); $out.Write([uint32]22)
$out.Write($bytes)
$out.Close()

# --- shortcut; the name is the Hebrew word for "annexes" ---
$name = -join ([char[]](0x05E0, 0x05E1, 0x05E4, 0x05D7, 0x05D9, 0x05DD))
$desktop = [Environment]::GetFolderPath('Desktop')
$lnk = Join-Path $desktop "$name.lnk"

$shell = New-Object -ComObject WScript.Shell
$s = $shell.CreateShortcut($lnk)
$s.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$s.Arguments = '"' + (Join-Path $PSScriptRoot 'app.vbs') + '"'
$s.WorkingDirectory = $root
$s.IconLocation = "$ico,0"
$s.Description = 'Legal annexes'
$s.Save()

Write-Output "Shortcut: $lnk"
