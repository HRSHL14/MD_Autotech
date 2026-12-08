<#
.SYNOPSIS
    MD AutoTech - Video & Image Web Compression Script (requires ffmpeg)
.DESCRIPTION
    Compresses MP4 videos for fast progressive streaming (720p, CRF 28, -movflags +faststart)
    and optimizes oversized PNG product images if ffmpeg is installed.
#>

$projectRoot = Split-Path -Parent $PSScriptRoot
$videosDir = Join-Path $projectRoot "public\videos"
$imagesDir = Join-Path $projectRoot "public\md-auto-images"

if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
    Write-Host "FFmpeg is not installed or not in PATH." -ForegroundColor Red
    Write-Host "Install it quickly on Windows with: winget install Gyan.FFmpeg" -ForegroundColor Yellow
    exit 1
}

Write-Host "=== 1. Compressing Videos for Fast Web Streaming ===" -ForegroundColor Cyan

$heroVideo = Join-Path $videosDir "hero video new.mp4"
if (Test-Path $heroVideo) {
    $tmpHero = Join-Path $videosDir "hero_tmp.mp4"
    Write-Host "Compressing hero video new.mp4 (720p, faststart, muted)..."
    ffmpeg -y -i $heroVideo -vcodec libx264 -crf 28 -preset slow -vf "scale=1280:-2" -movflags +faststart -an $tmpHero
    if ($LASTEXITCODE -eq 0 -and (Test-Path $tmpHero)) {
        Move-Item $tmpHero $heroVideo -Force
        Write-Host "Updated hero video new.mp4" -ForegroundColor Green
    }
}

$suspVideo = Join-Path $videosDir "susp-vid-new.mp4"
if (Test-Path $suspVideo) {
    $tmpSusp = Join-Path $videosDir "susp_tmp.mp4"
    Write-Host "Compressing susp-vid-new.mp4 (720p, faststart)..."
    ffmpeg -y -i $suspVideo -vcodec libx264 -crf 28 -preset slow -vf "scale=1280:-2" -c:a aac -b:a 96k -movflags +faststart $tmpSusp
    if ($LASTEXITCODE -eq 0 -and (Test-Path $tmpSusp)) {
        Move-Item $tmpSusp $suspVideo -Force
        Write-Host "Updated susp-vid-new.mp4" -ForegroundColor Green
    }
}

Write-Host "`n=== 2. Downscaling & Compressing Product PNGs ===" -ForegroundColor Cyan
$pngs = Get-ChildItem $imagesDir -Filter *.png
foreach ($png in $pngs) {
    $beforeKB = [Math]::Round($png.Length / 1024, 1)
    if ($beforeKB -gt 250) {
        $tmpPng = Join-Path $imagesDir ("tmp_" + $png.Name)
        ffmpeg -y -loglevel error -i $png.FullName -vf "scale=600:-1:flags=lanczos" -compression_level 9 $tmpPng
        if ($LASTEXITCODE -eq 0 -and (Test-Path $tmpPng)) {
            $afterKB = [Math]::Round((Get-Item $tmpPng).Length / 1024, 1)
            if ($afterKB -lt $beforeKB) {
                Move-Item $tmpPng $png.FullName -Force
                Write-Host "$($png.Name): ${beforeKB} KB -> ${afterKB} KB" -ForegroundColor Green
            } else {
                Remove-Item $tmpPng -Force
            }
        }
    }
}

Write-Host "`nDone! Commit and push the compressed assets to deploy." -ForegroundColor Cyan
