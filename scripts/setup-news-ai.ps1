# ใช้เฉพาะ Dev บน Windows x64 เก็บไฟล์ไว้ในแคชโครงการเท่านั้น
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '../node_modules/.cache/swoosh-news-ai'
New-Item -ItemType Directory -Path $root -Force | Out-Null
function Save-SwooshNewsAsset($name, $url, $checksum) {
  $file = Join-Path $root $name
  if (-not (Test-Path -LiteralPath $file)) {
    & curl.exe -fsSL --proto '=https' --proto-redir '=https' -o $file $url
    if ($LASTEXITCODE -ne 0) { throw "โหลด $name ไม่สำเร็จ" }
  }
  if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $checksum) {
    throw "ตรวจไฟล์ $name ไม่ผ่าน หยุดติดตั้ง"
  }
}
$model = 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main'
Save-SwooshNewsAsset 'Qwen3.5-0.8B-Q4_K_M.gguf' "$model/Qwen3.5-0.8B-Q4_K_M.gguf" 'bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517'
Save-SwooshNewsAsset 'mmproj-F16.gguf' "$model/mmproj-F16.gguf" '56e4c6cfe73b0c82e3e82bc518d7591997e61d81f723fc41a586f4fa69ea2453'
Save-SwooshNewsAsset 'llama.zip' 'https://github.com/ggml-org/llama.cpp/releases/download/b13810/llama-b13810-bin-win-cpu-x64.zip' '569042e4175c4c478a426aed1d6493c658fe41ae4217b60791125d998faa8e88'
if (-not (Test-Path -LiteralPath (Join-Path $root 'bin/llama-server.exe'))) {
  Expand-Archive -LiteralPath (Join-Path $root 'llama.zip') -DestinationPath (Join-Path $root 'bin')
}
Write-Output 'ตรวจไฟล์ AI สำหรับ Dev แล้ว'
