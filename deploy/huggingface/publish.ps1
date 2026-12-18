# Merakit lalu mengunggah satu Space Hugging Face dari folder backend/ atau ml/.
# Pakai: .\deploy\huggingface\publish.ps1 -Target api -Space <username>/putrimas-api
#        .\deploy\huggingface\publish.ps1 -Target ml  -Space <username>/putrimas-ml
# Saat diminta kata sandi git: username = akun Hugging Face, password = Access Token (write)
# milik Anda sendiri. Skrip ini tidak menyimpan token.
param(
    [Parameter(Mandatory)][ValidateSet("api", "ml")][string]$Target,
    [Parameter(Mandatory)][string]$Space
)
$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$src = if ($Target -eq "api") { "backend" } else { "ml" }
$stage = Join-Path $env:TEMP "hf-$Target"
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory $stage | Out-Null

robocopy (Join-Path $root $src) $stage /E /XD node_modules dist __pycache__ .pytest_cache tests test /XF .env | Out-Null
Copy-Item (Join-Path $PSScriptRoot "README-$Target.md") (Join-Path $stage "README.md") -Force

Push-Location $stage
git init -q -b main
git add -A
git commit -q -m "Deploy $Target"
git remote add space "https://huggingface.co/spaces/$Space"
git push --force space main
Pop-Location
Write-Host "Selesai. Pantau build di https://huggingface.co/spaces/$Space"
