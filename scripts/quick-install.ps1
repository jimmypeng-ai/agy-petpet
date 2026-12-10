[CmdletBinding()]
param(
    [string]$Repo = "",
    [string]$Version = "",
    [string]$LocalZip = "",
    [string]$InstallDir = "",
    [switch]$NoLaunch,
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($Repo)) {
    if (-not [string]::IsNullOrWhiteSpace($env:PETPET_REPO)) {
        $Repo = $env:PETPET_REPO
    } else {
        $Repo = "jimmypeng-ai/agy-petpet"
    }
}

if (-not $DryRun -and $env:OS -ne "Windows_NT") {
    Write-Error "PetPet Windows installer requires Windows 10/11 (use quick-install.sh on macOS)."
    exit 1
}

$TmpDir = Join-Path ([IO.Path]::GetTempPath()) ("petpet-win-install-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $TmpDir | Out-Null

try {
    $ZipFile = ""
    if (-not [string]::IsNullOrWhiteSpace($LocalZip)) {
        if (-not (Test-Path $LocalZip)) {
            throw "Local release ZIP not found: $LocalZip"
        }
        $ZipFile = (Resolve-Path $LocalZip).Path
    } else {
        $ApiUrl = "https://api.github.com/repos/$Repo/releases"
        if (-not [string]::IsNullOrWhiteSpace($Version)) {
            $Tag = if ($Version.StartsWith("v")) { $Version } else { "v$Version" }
            $ApiUrl = "$ApiUrl/tags/$Tag"
        } else {
            $ApiUrl = "$ApiUrl/latest"
        }

        Write-Host "Fetching release metadata from $ApiUrl..."
        $Headers = @{
            "Accept"     = "application/vnd.github+json"
            "User-Agent" = "PetPet-QuickInstall-Windows"
        }
        $ReleaseData = Invoke-RestMethod -Uri $ApiUrl -Headers $Headers -Method Get
        $Asset = $ReleaseData.assets | Where-Object { $_.name -like "*-windows-x64.zip" } | Select-Object -First 1
        if (-not $Asset -or [string]::IsNullOrWhiteSpace($Asset.browser_download_url)) {
            throw "Could not find *-windows-x64.zip asset in $Repo release."
        }

        $ZipFile = Join-Path $TmpDir "petpet-windows-x64.zip"
        Write-Host "Downloading $($Asset.browser_download_url)..."
        Invoke-WebRequest -Uri $Asset.browser_download_url -OutFile $ZipFile -UseBasicParsing
    }

    $ExtractDir = Join-Path $TmpDir "extracted"
    New-Item -ItemType Directory -Force -Path $ExtractDir | Out-Null
    Expand-Archive -Path $ZipFile -DestinationPath $ExtractDir -Force

    $InstallScript = Get-ChildItem -Path $ExtractDir -Filter "install.ps1" -Recurse -Depth 2 | Select-Object -First 1
    if (-not $InstallScript) {
        throw "Invalid Windows release archive (missing install.ps1)."
    }

    $StageRoot = $InstallScript.Directory.FullName
    foreach ($required in @("PetPetOverlay", "skins", "studio.html", "plugin", "install.cmd")) {
        $checkPath = Join-Path $StageRoot $required
        if (-not (Test-Path $checkPath)) {
            throw "Invalid Windows release archive (missing $required in $StageRoot)."
        }
    }

    if ($DryRun) {
        Write-Host "Dry-run OK. Verified Windows release archive layout at ${StageRoot}:"
        Get-ChildItem -Path $StageRoot | Format-Table Name, Mode, Length -AutoSize | Out-String | Write-Host
        return
    }

    $InstallArgs = @()
    if (-not [string]::IsNullOrWhiteSpace($InstallDir)) {
        $InstallArgs += @("-InstallDir", $InstallDir)
    }
    if ($NoLaunch) {
        $InstallArgs += "-NoLaunch"
    }

    & $InstallScript.FullName @InstallArgs
} finally {
    if (Test-Path $TmpDir) {
        Remove-Item -Recurse -Force $TmpDir -ErrorAction SilentlyContinue
    }
}
