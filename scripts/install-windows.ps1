[CmdletBinding()]
param(
    [switch]$NoLaunch
)

$ErrorActionPreference = "Stop"

if ($env:OS -ne "Windows_NT") {
    Write-Error "scripts/install-windows.ps1 supports Windows 10/11 only."
    exit 1
}

foreach ($cmd in @("node", "pnpm", "dotnet")) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Error "Required command '$cmd' was not found in PATH."
        exit 1
    }
}

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Push-Location $RepoRoot
try {
    Write-Host "[1/4] Installing workspace dependencies..."
    pnpm install

    Write-Host "[2/4] Building @petpet/engine, Studio web/MCP bundle, and MCP server..."
    pnpm build

    Write-Host "[3/4] Publishing native Windows WPF overlay app (.NET 8)..."
    $OutDir = Join-Path $RepoRoot "packages\windows-overlay\dist\PetPetOverlay"
    if (Test-Path $OutDir) {
        Remove-Item -Recurse -Force $OutDir
    }
    dotnet publish "packages\windows-overlay\PetPetOverlay.csproj" `
        -c Release `
        -r win-x64 `
        --self-contained false `
        -o $OutDir

    Copy-Item -Recurse -Force (Join-Path $RepoRoot "skins") (Join-Path $OutDir "skins")
    $StudioHtml = Join-Path $RepoRoot "plugin\mcp-server\dist\studio.html"
    if (Test-Path $StudioHtml) {
        Copy-Item -Force $StudioHtml (Join-Path $OutDir "studio.html")
    }

    Write-Host "[4/4] Linking Antigravity plugin and initializing local skin directory..."
    $LocalSkinsDir = Join-Path $HOME ".petpet\local-skins"
    $PluginsParent = Join-Path $HOME ".gemini\config\plugins"
    $PluginTarget = Join-Path $PluginsParent "petpet"
    $PluginSource = Join-Path $RepoRoot "plugin"

    New-Item -ItemType Directory -Force -Path $LocalSkinsDir | Out-Null
    New-Item -ItemType Directory -Force -Path $PluginsParent | Out-Null

    if (Test-Path $PluginTarget) {
        $existing = Get-Item $PluginTarget -Force
        if ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            $existing.Delete()
        }
    }

    if (-not (Test-Path $PluginTarget)) {
        try {
            New-Item -ItemType Junction -Path $PluginTarget -Target $PluginSource | Out-Null
            Write-Host "Linked junction $PluginTarget -> $PluginSource"
        } catch {
            Copy-Item -Recurse -Force $PluginSource $PluginTarget
            Write-Host "Copied plugin directory to $PluginTarget"
        }
    } else {
        Write-Host "Skipped plugin link: $PluginTarget already exists."
    }

    if (-not $NoLaunch) {
        Get-Process -Name "PetPetOverlay" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 300
        $ExePath = Join-Path $OutDir "PetPetOverlay.exe"
        Start-Process -FilePath $ExePath
        Write-Host "Launched $ExePath"
    }

    Write-Host "Done."
} finally {
    Pop-Location
}
