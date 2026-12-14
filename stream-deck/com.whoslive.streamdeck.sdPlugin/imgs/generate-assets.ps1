Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
function Poly($g, $brush, $coords) {
    $points = [Drawing.PointF[]] @($(for ($i=0; $i -lt $coords.Count; $i+=2) { [Drawing.PointF]::new($coords[$i], $coords[$i+1]) }))
    $g.FillPolygon($brush, $points)
}
function Render($kind, $size, $file, $key = $false) {
    $canvas = [Drawing.Bitmap]::new(576,576)
    $g = [Drawing.Graphics]::FromImage($canvas)
    $g.SmoothingMode = 'AntiAlias'
    $g.ScaleTransform(8,8)
    $white = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(246,250,255))
    $teal = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#00e5b0'))
    $dark = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#070b12'))
    $pen = [Drawing.Pen]::new($white,4)
    $pen.LineJoin = 'Round'
    if ($key) {
        $g.Clear([Drawing.ColorTranslator]::FromHtml('#070b12'))
        $accent = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Point]::new(0,0),[Drawing.Point]::new(72,0),[Drawing.ColorTranslator]::FromHtml('#0077cf'),[Drawing.ColorTranslator]::FromHtml('#00e5b0'))
        $g.FillRectangle($accent,12,65,48,2)
        $accent.Dispose()
    }
    if ($kind -eq 'category') {
        $g.DrawEllipse($pen,10,10,52,52)
        Poly $g $white @(29,22,29,50,50,36)
    } elseif ($kind -eq 'folder') {
        $path = [Drawing.Drawing2D.GraphicsPath]::new()
        $path.AddLines([Drawing.PointF[]]@([Drawing.PointF]::new(12,23),[Drawing.PointF]::new(12,17),[Drawing.PointF]::new(29,17),[Drawing.PointF]::new(35,23),[Drawing.PointF]::new(59,23),[Drawing.PointF]::new(59,54),[Drawing.PointF]::new(12,54)))
        $path.CloseFigure()
        $g.DrawPath($pen,$path)
        $g.DrawLine($pen,13,29,58,29)
        if ($key) { Poly $g $teal @(30,35,30,48,43,41.5) } else { Poly $g $white @(30,35,30,48,43,41.5) }
        $path.Dispose()
    } elseif ($kind -eq 'scene') {
        $g.DrawRectangle($pen,11,15,35,26)
        if ($key) { $scenePen=[Drawing.Pen]::new($teal,4) } else { $scenePen=[Drawing.Pen]::new($white,4) }
        $g.FillRectangle($dark,27,30,35,26)
        $g.DrawRectangle($scenePen,27,30,35,26)
        $g.DrawLine($scenePen,14,51,22,51)
        $g.DrawLine($scenePen,14,51,14,44)
        Poly $g $(if ($key) { $teal } else { $white }) @(9,46,14,39,19,46)
        Poly $g $(if ($key) { $teal } else { $white }) @(41,36,41,50,52,43)
        $scenePen.Dispose()
    }
    $output = [Drawing.Bitmap]::new($size,$size)
    $og = [Drawing.Graphics]::FromImage($output)
    $og.InterpolationMode = 'HighQualityBicubic'
    $og.DrawImage($canvas,0,0,$size,$size)
    $output.Save((Join-Path $root $file),[Drawing.Imaging.ImageFormat]::Png)
    $og.Dispose(); $output.Dispose(); $g.Dispose(); $canvas.Dispose()
    $white.Dispose(); $teal.Dispose(); $dark.Dispose(); $pen.Dispose()
}
New-Item -ItemType Directory -Force (Join-Path $root 'actions/switch-scene') | Out-Null
foreach ($scale in 1,2) {
    $suffix = if ($scale -eq 2) { '@2x' } else { '' }
    Render 'category' (28*$scale) "plugin/category-icon$suffix.png"
    foreach ($action in 'open-folder','switch-scene') {
        $kind = if ($action -eq 'open-folder') { 'folder' } else { 'scene' }
        Render $kind (20*$scale) "actions/$action/icon$suffix.png"
        Render $kind (72*$scale) "actions/$action/key$suffix.png" $true
    }
}
$logo = [Drawing.Image]::FromFile((Join-Path $root '../../../assets/icon.png'))
foreach ($size in 288,512) {
    $suffix = if ($size -eq 512) { '@2x' } else { '' }
    $bitmap = [Drawing.Bitmap]::new($size,$size)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = 'HighQualityBicubic'
    $graphics.DrawImage($logo,0,0,$size,$size)
    $bitmap.Save((Join-Path $root "plugin/marketplace$suffix.png"),[Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose(); $bitmap.Dispose()
}
$logo.Dispose()
