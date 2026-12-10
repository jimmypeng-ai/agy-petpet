[CmdletBinding()]
param(
    [switch]$PurgeSkins
)

$ErrorActionPreference = "Stop"

Get-Process -Name "PetPetOverlay" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 250

$AppDirs = @()
if ($env:LOCALAPPDATA) {
    $AppDirs += (Join-Path $env:LOCALAPPDATA "Programs\PetPet")
}
$AppDirs += (Join-Path $HOME ".petpet\app")

foreach ($dir in $AppDirs) {
    if ($dir -and (Test-Path $dir)) {
        Remove-Item -Recurse -Force $dir
        Write-Host "Removed $dir"
    }
}

if ($env:APPDATA) {
    $ShortcutPath = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\PetPet.lnk"
    if (Test-Path $ShortcutPath) {
        Remove-Item -Force $ShortcutPath
        Write-Host "Removed Start Menu shortcut $ShortcutPath"
    }
}

$PluginLink = Join-Path $HOME ".gemini\config\plugins\petpet"
if (Test-Path $PluginLink) {
    $item = Get-Item $PluginLink -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        $item.Delete()
        Write-Host "Removed plugin junction $PluginLink"
    } else {
        Remove-Item -Recurse -Force $PluginLink
        Write-Host "Removed plugin directory $PluginLink"
    }
}

$PluginStore = Join-Path $HOME ".petpet\plugin"
if (Test-Path $PluginStore) {
    Remove-Item -Recurse -Force $PluginStore
    Write-Host "Removed $PluginStore"
}

$LocalSkins = Join-Path $HOME ".petpet\local-skins"
if ($PurgeSkins -and (Test-Path $LocalSkins)) {
    Remove-Item -Recurse -Force $LocalSkins
    Write-Host "Purged $LocalSkins"
} else {
    Write-Host "Kept personal custom skins in $LocalSkins (pass -PurgeSkins to delete)."
}

Write-Host "PetPet uninstalled."
