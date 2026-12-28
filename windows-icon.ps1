$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$bitmap = [System.Drawing.Bitmap]::new(256,256)
$canvas = [System.Drawing.Graphics]::FromImage($bitmap)
$canvas.SmoothingMode = 'AntiAlias'
$canvas.TextRenderingHint = 'AntiAliasGridFit'
$blue = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(53,76,203))
$shape = [System.Drawing.Drawing2D.GraphicsPath]::new()
$shape.AddArc(4,4,100,100,180,90)
$shape.AddArc(152,4,100,100,270,90)
$shape.AddArc(152,152,100,100,0,90)
$shape.AddArc(4,152,100,100,90,90)
$shape.CloseFigure()
$canvas.FillPath($blue,$shape)
$font = [System.Drawing.Font]::new('Segoe UI',130,[System.Drawing.FontStyle]::Bold,[System.Drawing.GraphicsUnit]::Pixel)
$format = [System.Drawing.StringFormat]::new()
$format.Alignment = 'Center'
$format.LineAlignment = 'Center'
$canvas.DrawString('AF',$font,[System.Drawing.Brushes]::White,([System.Drawing.RectangleF]::new(0,-5,256,256)),$format)
$png = [System.IO.MemoryStream]::new()
$bitmap.Save($png,[System.Drawing.Imaging.ImageFormat]::Png)
$writer = [System.IO.BinaryWriter]::new([System.IO.File]::Create((Join-Path $PSScriptRoot 'abhiforge.ico')))
try {
 $writer.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0))
 $writer.Write([int]$png.Length)
 $writer.Write([int]22)
 $writer.Write($png.ToArray())
} finally {
 foreach($resource in @($writer,$png,$format,$font,$shape,$blue,$canvas,$bitmap)){ $resource.Dispose() }
}
