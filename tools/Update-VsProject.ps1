<#
.SYNOPSIS
    Updates the file list of src\Markly.vcxproj and src\Markly.vcxproj.filters from the folders on disk.

.DESCRIPTION
    The Visual Studio project is a Makefile project (the build runs the Tauri / npm build). Its files are
    listed explicitly so that Solution Explorer shows exactly the folder structure of the project:

        package.json
        frontend\...   (HTML, CSS, TypeScript, Vite and TypeScript configuration)
        backend\...    (Rust sources, Cargo and Tauri configuration, capabilities, icons)

    Generated folders (node_modules, dist, backend\target, backend\gen) are skipped.
    Run it after adding, moving or deleting files:  npm run vs:project  (in the src folder).
#>

$ErrorActionPreference = "Stop"

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$sourceRoot = Join-Path $repositoryRoot "src"
$projectPath = Join-Path $sourceRoot "Markly.vcxproj"
$filtersPath = Join-Path $sourceRoot "Markly.vcxproj.filters"
$sourceFolders = @("frontend", "backend")
$rootFiles = @("package.json")
$excludedFolders = @("node_modules", "dist", "target", "gen")

function Get-RelativePath([string] $path)
{
    return $path.Substring($sourceRoot.Length + 1)
}

function Test-Excluded([string] $relativePath)
{
    foreach ($segment in $relativePath.Split("\"))
    {
        if ($excludedFolders -contains $segment)
        {
            return $true
        }
    }

    return $false
}

function Get-StableGuid([string] $text)
{
    $md5 = [System.Security.Cryptography.MD5]::Create()
    $bytes = $md5.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($text.ToLowerInvariant()))

    return ([guid]::new($bytes)).ToString("B").ToUpperInvariant()
}

function ConvertTo-XmlText([string] $text)
{
    return [System.Security.SecurityElement]::Escape($text)
}

function Write-Utf8File([string] $path, [string[]] $lines)
{
    $encoding = New-Object System.Text.UTF8Encoding($false)
    $content = ($lines -join "`r`n") + "`r`n"

    [System.IO.File]::WriteAllText($path, $content, $encoding)
}

# Collect project files.

$files = New-Object System.Collections.Generic.List[string]

foreach ($file in $rootFiles)
{
    if (Test-Path (Join-Path $sourceRoot $file))
    {
        $files.Add($file)
    }
}

foreach ($folder in $sourceFolders)
{
    $folderPath = Join-Path $sourceRoot $folder

    Get-ChildItem -Path $folderPath -Recurse -File | ForEach-Object {
        $relativePath = Get-RelativePath $_.FullName

        if (-not (Test-Excluded $relativePath))
        {
            $files.Add($relativePath)
        }
    }
}

$sortedFiles = $files | Sort-Object { $_.ToLowerInvariant() }

# Collect folders (every parent folder of every file) for the filters.

$folders = New-Object System.Collections.Generic.SortedSet[string]([System.StringComparer]::OrdinalIgnoreCase)

foreach ($file in $sortedFiles)
{
    $parent = Split-Path -Parent $file

    while ($parent -ne "")
    {
        [void] $folders.Add($parent)
        $parent = Split-Path -Parent $parent
    }
}

# Update the file list in the project (everything else in the project stays as it is).

$itemLines = @('  <ItemGroup Label="SourceFiles">')

foreach ($file in $sortedFiles)
{
    $itemLines += "    <None Include=""$(ConvertTo-XmlText $file)"" />"
}

$itemLines += '  </ItemGroup>'

$project = [System.IO.File]::ReadAllText($projectPath)
$pattern = '(?s)  <ItemGroup(?: Label="SourceFiles")?>\s*<None Include=.*?</ItemGroup>'

if ($project -notmatch $pattern)
{
    throw "The file list was not found in $projectPath."
}

$project = [regex]::Replace($project, $pattern, [System.Text.RegularExpressions.MatchEvaluator] { param($match) $itemLines -join "`r`n" })
$project = $project.Replace("`r`n", "`n").TrimEnd("`n")

Write-Utf8File $projectPath ($project -split "`n")

# Regenerate the filters: one Solution Explorer folder per directory.

$filterLines = @(
    '<?xml version="1.0" encoding="utf-8"?>',
    '<Project ToolsVersion="4.0" xmlns="http://schemas.microsoft.com/developer/msbuild/2003">',
    '  <ItemGroup>'
)

foreach ($folder in $folders)
{
    $filterLines += "    <Filter Include=""$(ConvertTo-XmlText $folder)"">"
    $filterLines += "      <UniqueIdentifier>$(Get-StableGuid $folder)</UniqueIdentifier>"
    $filterLines += '    </Filter>'
}

$filterLines += '  </ItemGroup>'
$filterLines += '  <ItemGroup>'

foreach ($file in $sortedFiles)
{
    $parent = Split-Path -Parent $file

    if ($parent -eq "")
    {
        $filterLines += "    <None Include=""$(ConvertTo-XmlText $file)"" />"

        continue
    }

    $filterLines += "    <None Include=""$(ConvertTo-XmlText $file)"">"
    $filterLines += "      <Filter>$(ConvertTo-XmlText $parent)</Filter>"
    $filterLines += '    </None>'
}

$filterLines += '  </ItemGroup>'
$filterLines += '</Project>'

Write-Utf8File $filtersPath $filterLines

Write-Host "Markly.vcxproj updated: $($sortedFiles.Count) files in $($folders.Count) folders."
