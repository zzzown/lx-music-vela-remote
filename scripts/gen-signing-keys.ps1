param(
  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string]$Password
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$CertDir = Join-Path $RootDir "certs"
$JksPath = Join-Path $CertDir "lxband.jks"
$PrivPem = Join-Path $CertDir "private.pem"
$CertPem = Join-Path $CertDir "certificate.pem"
$Keytool = "D:\Dev\jdk-17\bin\keytool.exe"
$Python  = "D:\Python313\python.exe"
$Alias   = "lxband"

New-Item -ItemType Directory -Force -Path $CertDir | Out-Null

if (-not (Test-Path $JksPath)) {
  Write-Host "[keys] Generating RSA-2048 PKCS12 keystore: $JksPath"
  & $Keytool -genkeypair `
    -keystore $JksPath `
    -storetype PKCS12 `
    -storepass $Password `
    -keypass $Password `
    -alias $Alias `
    -keyalg RSA `
    -keysize 2048 `
    -validity 3650 `
    -dname "CN=LXBand, OU=Band, O=LXBand, L=Beijing, ST=Beijing, C=CN" `
    -noprompt
  if ($LASTEXITCODE -ne 0) { throw "keytool failed with exit code $LASTEXITCODE" }
} else {
  Write-Host "[keys] Reusing existing keystore: $JksPath"
}

Write-Host "[keys] Exporting PEM private key and X.509 certificate for Vela..."
$PyScript = @"
from cryptography.hazmat.primitives.serialization import pkcs12, Encoding, PrivateFormat, NoEncryption
from cryptography.hazmat.primitives import hashes
import sys

jks_path, password, priv_path, cert_path = sys.argv[1:5]
with open(jks_path, 'rb') as f:
    private_key, cert, _ = pkcs12.load_key_and_certificates(f.read(), password.encode('utf-8'))

with open(priv_path, 'wb') as f:
    f.write(private_key.private_bytes(Encoding.PEM, PrivateFormat.PKCS8, NoEncryption()))

with open(cert_path, 'wb') as f:
    f.write(cert.public_bytes(Encoding.PEM))

print('SUBJECT:', cert.subject.rfc4514_string())
print('SHA256 :', cert.fingerprint(hashes.SHA256()).hex().upper())
"@
& $Python -c $PyScript $JksPath $Password $PrivPem $CertPem
if ($LASTEXITCODE -ne 0) { throw "PEM export failed with exit code $LASTEXITCODE" }

# Distribute to Vela band-app/sign/{release,debug}
foreach ($mode in @("release", "debug")) {
  $Target = Join-Path $RootDir "band-app\sign\$mode"
  New-Item -ItemType Directory -Force -Path $Target | Out-Null
  Copy-Item -Force $PrivPem (Join-Path $Target "private.pem")
  Copy-Item -Force $CertPem (Join-Path $Target "certificate.pem")
}

# Distribute to lx-music-mobile/android
$AndroidDir = Join-Path $RootDir "lx-music-mobile\android"
$AndroidAppDir = Join-Path $AndroidDir "app"
if (Test-Path $AndroidAppDir) {
  Copy-Item -Force $JksPath (Join-Path $AndroidAppDir "lxband.jks")
  $Props = @"
storeFile=lxband.jks
storePassword=$Password
keyAlias=$Alias
keyPassword=$Password
"@
  Set-Content -Path (Join-Path $AndroidDir "keystore.properties") -Value $Props -Encoding ASCII
  Write-Host "[keys] Installed keystore + keystore.properties into lx-music-mobile/android"
} else {
  Write-Warning "[keys] lx-music-mobile/android/app not found yet; re-run after cloning."
}

Write-Host "[keys] DONE"
