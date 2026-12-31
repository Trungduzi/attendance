$ErrorActionPreference = "Stop"
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    New-Item -ItemType Directory -Path .smoke -Force | Out-Null
    $compiler = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    & $compiler /nologo /platform:x64 /codepage:65001 /r:System.Drawing.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /main:InstallerTest /out:.smoke\InstallerTest.exe desktop\Installer.cs desktop\InstallerTest.cs
    if ($LASTEXITCODE) { throw "Test compilation failed" }
    & .\.smoke\InstallerTest.exe
    if ($LASTEXITCODE) { throw "Installer test failed" }
} finally { Pop-Location }
