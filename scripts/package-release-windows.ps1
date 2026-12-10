[CmdletBinding()]
param(
    [string]$Version = "",
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Push-Location $RepoRoot
try {
    if ([string]::IsNullOrWhiteSpace($Version)) {
        $PkgJson = Get-Content -Raw -Encoding UTF8 (Join-Path $RepoRoot "package.json") | ConvertFrom-Json
        $Version = $PkgJson.version
    }
    if (-not $Version.StartsWith("v")) {
        $Version = "v$Version"
    }

    if (-not $SkipBuild) {
        Write-Host "[1/3] Building JS/MCP bundles..."
        pnpm build
        if ($LASTEXITCODE -ne 0) { throw "pnpm build failed with exit code $LASTEXITCODE" }

        Write-Host "[2/3] Publishing self-contained Windows x64 WPF binary (.NET 8)..."
        $PublishOut = Join-Path $RepoRoot "packages\windows-overlay\publish\win-x64"
        if (Test-Path $PublishOut) {
            Remove-Item -Recurse -Force $PublishOut
        }
        dotnet publish "packages/windows-overlay/PetPetOverlay.csproj" `
            -c Release `
            -r win-x64 `
            --self-contained true `
            -p:PublishSingleFile=false `
            -o $PublishOut
        if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed with exit code $LASTEXITCODE" }
    }

    $PublishDir = Join-Path $RepoRoot "packages\windows-overlay\publish\win-x64"
    if (-not (Test-Path (Join-Path $PublishDir "PetPetOverlay.exe"))) {
        throw "Missing published PetPetOverlay.exe at $PublishDir"
    }

    $OutRoot = Join-Path $RepoRoot "dist-release"
    $StageName = "PetPet-$Version-windows-x64"
    $StageDir = Join-Path $OutRoot $StageName
    $ZipName = "PetPet-$Version-windows-x64.zip"
    $ZipPath = Join-Path $OutRoot $ZipName

    if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }
    if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }

    New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "PetPetOverlay") | Out-Null
    New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "plugin\bin") | Out-Null
    New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "plugin\mcp-server") | Out-Null

    Write-Host "[3/3] Assembling Windows release archive at $ZipPath..."

    Copy-Item -Recurse -Force (Join-Path $PublishDir "*") (Join-Path $StageDir "PetPetOverlay")
    Copy-Item -Recurse -Force (Join-Path $RepoRoot "skins") (Join-Path $StageDir "skins")

    $StudioHtml = Join-Path $RepoRoot "plugin\mcp-server\dist\studio.html"
    if (-not (Test-Path $StudioHtml)) {
        throw "Missing built Studio bundle at $StudioHtml; run pnpm build first."
    }
    Copy-Item -Force $StudioHtml (Join-Path $StageDir "studio.html")

    Copy-Item -Force (Join-Path $RepoRoot "plugin\plugin.json") (Join-Path $StageDir "plugin\plugin.json")
    Copy-Item -Force (Join-Path $RepoRoot "plugin\hooks.json") (Join-Path $StageDir "plugin\hooks.json")
    Copy-Item -Force (Join-Path $RepoRoot "plugin\mcp_config.json") (Join-Path $StageDir "plugin\mcp_config.json")
    Copy-Item -Recurse -Force (Join-Path $RepoRoot "plugin\assets") (Join-Path $StageDir "plugin\assets")
    Copy-Item -Recurse -Force (Join-Path $RepoRoot "plugin\skills") (Join-Path $StageDir "plugin\skills")
    Copy-Item -Recurse -Force (Join-Path $RepoRoot "plugin\sidecars") (Join-Path $StageDir "plugin\sidecars")
    Copy-Item -Recurse -Force (Join-Path $RepoRoot "plugin\mcp-server\dist") (Join-Path $StageDir "plugin\mcp-server\dist")
    Copy-Item -Force (Join-Path $RepoRoot "plugin\bin\petpet-emit.mjs") (Join-Path $StageDir "plugin\bin\petpet-emit.mjs")
    Copy-Item -Force (Join-Path $RepoRoot "plugin\bin\petpet-install-skin.mjs") (Join-Path $StageDir "plugin\bin\petpet-install-skin.mjs")

    $InstallPs1 = @'
[CmdletBinding()]
param(
    [string]$InstallDir = "",
    [switch]$NoLaunch
)

$ErrorActionPreference = "Stop"

$StageDir = $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($InstallDir)) {
    if (-not [string]::IsNullOrWhiteSpace($env:PETPET_INSTALL_DIR)) {
        $InstallDir = $env:PETPET_INSTALL_DIR
    } elseif ($env:LOCALAPPDATA) {
        $InstallDir = Join-Path $env:LOCALAPPDATA "Programs\PetPet"
    } else {
        $InstallDir = Join-Path $HOME ".petpet\app"
    }
}

$PluginStore = Join-Path $HOME ".petpet\plugin"
$LocalSkins = Join-Path $HOME ".petpet\local-skins"
$PluginsParent = Join-Path $HOME ".gemini\config\plugins"
$PluginTarget = Join-Path $PluginsParent "petpet"

Get-Process -Name "PetPetOverlay" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 300

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
New-Item -ItemType Directory -Force -Path $LocalSkins | Out-Null
New-Item -ItemType Directory -Force -Path $PluginsParent | Out-Null

Copy-Item -Recurse -Force (Join-Path $StageDir "PetPetOverlay\*") $InstallDir
if (Test-Path (Join-Path $InstallDir "skins")) {
    Remove-Item -Recurse -Force (Join-Path $InstallDir "skins")
}
Copy-Item -Recurse -Force (Join-Path $StageDir "skins") (Join-Path $InstallDir "skins")
Copy-Item -Force (Join-Path $StageDir "studio.html") (Join-Path $InstallDir "studio.html")

if (Test-Path $PluginStore) {
    Remove-Item -Recurse -Force $PluginStore
}
New-Item -ItemType Directory -Force -Path $PluginStore | Out-Null
Copy-Item -Recurse -Force (Join-Path $StageDir "plugin\*") $PluginStore

if (Test-Path $PluginTarget) {
    $existing = Get-Item $PluginTarget -Force
    if ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        $existing.Delete()
    } else {
        Remove-Item -Recurse -Force $PluginTarget
    }
}

try {
    New-Item -ItemType Junction -Path $PluginTarget -Target $PluginStore | Out-Null
} catch {
    Copy-Item -Recurse -Force $PluginStore $PluginTarget
}

$ExePath = Join-Path $InstallDir "PetPetOverlay.exe"

if ($env:APPDATA) {
    try {
        $StartMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
        $ShortcutPath = Join-Path $StartMenuDir "PetPet.lnk"
        $WshShell = New-Object -ComObject WScript.Shell
        $Shortcut = $WshShell.CreateShortcut($ShortcutPath)
        $Shortcut.TargetPath = $ExePath
        $Shortcut.WorkingDirectory = $InstallDir
        $Shortcut.Description = "PetPet Desktop Companion for Antigravity"
        $Shortcut.Save()
    } catch {
        # Ignore shortcut creation failure in headless sessions.
    }
}

$SkipLaunch = $NoLaunch -or ($env:PETPET_NO_LAUNCH -eq "1")
if (-not $SkipLaunch) {
    Start-Process -FilePath $ExePath -WorkingDirectory $InstallDir
}

Write-Host "Installed PetPetOverlay -> $ExePath"
Write-Host "Installed Antigravity plugin -> $PluginTarget"
'@

    Set-Content -Path (Join-Path $StageDir "install.ps1") -Value $InstallPs1 -Encoding UTF8

    $InstallCmd = "@echo off`r`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File `"%~dp0install.ps1`" %*`r`n"
    Set-Content -Path (Join-Path $StageDir "install.cmd") -Value $InstallCmd -Encoding ASCII

    $ReadmeNote = @'
PetPet Windows 10/11 x64 Release (Zero-Build)
=============================================

Quick Install:
1. Double-click `install.cmd` (or run `powershell -ExecutionPolicy Bypass -File .\install.ps1`).
2. `PetPetOverlay.exe` will be installed under `%LOCALAPPDATA%\Programs\PetPet`
   and Antigravity plugin hooks/skills/MCP will be linked to `%USERPROFILE%\.gemini\config\plugins\petpet`.
3. Look for the orange paw icon in the Windows system tray and your floating desktop companion.

Requirements:
- Windows 10 (1903+) or Windows 11 (x64)
- Node.js 18+ (used by Antigravity hook emitter and MCP Studio server)
'@
    Set-Content -Path (Join-Path $StageDir "README-INSTALL.txt") -Value $ReadmeNote -Encoding UTF8

    Compress-Archive -Path $StageDir -DestinationPath $ZipPath -Force

    $Hash = (Get-FileHash -Path $ZipPath -Algorithm SHA256).Hash.ToLowerInvariant()
    $SumsPath = Join-Path $OutRoot "SHA256SUMS-windows.txt"
    Set-Content -Path $SumsPath -Value "$Hash  $ZipName" -Encoding ASCII

    Remove-Item -Recurse -Force $StageDir
    Write-Host "Created $ZipPath"
    Get-Content $SumsPath
} finally {
    Pop-Location
}
