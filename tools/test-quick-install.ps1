$ErrorActionPreference = 'Stop'
$Fixture = Join-Path ([IO.Path]::GetTempPath()) ('petpet-installer-test-' + [Guid]::NewGuid().ToString('N'))
$Stage = Join-Path $Fixture 'PetPet-fixture'
$script:FixtureZip = Join-Path $Fixture 'release.zip'
$script:Requests = [Collections.Generic.List[string]]::new()
$script:ResponseKind = 'modern'
$script:ReleaseUri = 'https://github.com/fixture/petpet/releases/tag/v9.8.7'
function Invoke-RestMethod { throw 'Installer must not depend on the rate-limited GitHub API' }
function Invoke-WebRequest {
    param([string]$Uri, [string]$Method, [string]$OutFile, [switch]$UseBasicParsing)
    $script:Requests.Add($Uri)
    if ($Method -eq 'Head') {
        if ($script:ResponseKind -eq 'legacy') {
            return [pscustomobject]@{ BaseResponse = [pscustomobject]@{ ResponseUri = [uri]$script:ReleaseUri } }
        }
        return [pscustomobject]@{ BaseResponse = [pscustomobject]@{ RequestMessage = [pscustomobject]@{ RequestUri = [uri]$script:ReleaseUri } } }
    }
    if ($Uri -ne 'https://github.com/fixture/petpet/releases/download/v9.8.7/PetPet-v9.8.7-windows-x64.zip') {
        throw "Unexpected download URL: $Uri"
    }
    Copy-Item $script:FixtureZip $OutFile
}
try {
    foreach ($directory in @('PetPetOverlay', 'skins', 'plugin')) {
        $dir = Join-Path $Stage $directory
        New-Item -ItemType Directory -Force $dir | Out-Null
        Set-Content (Join-Path $dir 'fixture.txt') 'fixture'
    }
    foreach ($file in @('install.ps1', 'install.cmd', 'studio.html')) {
        Set-Content (Join-Path $Stage $file) 'throw "Dry run must not execute the installer"'
    }
    Compress-Archive -Path $Stage -DestinationPath $script:FixtureZip
    $Installer = Join-Path $PSScriptRoot '../scripts/quick-install.ps1'
    foreach ($kind in @('modern', 'legacy')) {
        $script:ResponseKind = $kind
        $script:Requests.Clear()
        & $Installer -Repo fixture/petpet -DryRun
        if ($script:Requests.Count -ne 2) { throw "Expected latest redirect and archive download for $kind" }
    }
    $script:Requests.Clear()
    & $Installer -Repo fixture/petpet -Version 9.8.7 -DryRun
    if ($script:Requests.Count -ne 1) { throw 'Explicit versions must not request release metadata' }
    $script:ReleaseUri = 'https://github.com/fixture/petpet/releases'
    $rejected = $false
    try { & $Installer -Repo fixture/petpet -DryRun } catch { $rejected = $true }
    if (-not $rejected) { throw 'Invalid latest-release redirect must fail' }
    Write-Host 'Windows quick-install resolution: 4 checks passed without GitHub API access'
} finally {
    Remove-Item -Recurse -Force $Fixture -ErrorAction SilentlyContinue
}
