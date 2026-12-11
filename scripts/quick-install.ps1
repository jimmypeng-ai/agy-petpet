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
        if (-not [string]::IsNullOrWhiteSpace($Version)) {
            $Tag = if ($Version.StartsWith("v")) { $Version } else { "v$Version" }
        } else {
            Write-Host "Resolving the latest release from GitHub..."
            $Response = Invoke-WebRequest -Uri "https://github.com/$Repo/releases/latest" -Method Head -UseBasicParsing
            # Windows PowerShell 5.1 uses ResponseUri; PowerShell 7 uses RequestMessage.RequestUri.
            $ResolvedUri = if ($Response.BaseResponse.ResponseUri) {
                $Response.BaseResponse.ResponseUri.AbsoluteUri
            } else {
                $Response.BaseResponse.RequestMessage.RequestUri.AbsoluteUri
            }
            $ReleasePrefix = "https://github.com/$Repo/releases/tag/"
            if (-not $ResolvedUri -or -not $ResolvedUri.StartsWith($ReleasePrefix, [StringComparison]::Ordinal)) {
                throw "Could not resolve the latest release for $Repo."
            }
            $Tag = $ResolvedUri.Substring($ReleasePrefix.Length)
        }
        if ([string]::IsNullOrWhiteSpace($Tag) -or $Tag -match '[/?#]') {
            throw "Invalid release tag."
        }
        $DownloadUrl = "https://github.com/$Repo/releases/download/$Tag/PetPet-$Tag-windows-x64.zip"

        $ZipFile = Join-Path $TmpDir "petpet-windows-x64.zip"
        Write-Host "Downloading $DownloadUrl..."
        Invoke-WebRequest -Uri $DownloadUrl -OutFile $ZipFile -UseBasicParsing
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
