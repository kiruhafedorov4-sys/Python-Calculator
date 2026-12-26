$ErrorActionPreference = 'Stop'
if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) { throw 'Install JDK 17 and add keytool to PATH.' }
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'Install GitHub CLI and sign in with gh auth login.' }
gh auth status
if ($LASTEXITCODE -ne 0) { throw 'Sign in with gh auth login first.' }
$repo = Read-Host 'GitHub repository (owner/name)'
if ($repo -notmatch '^[\w.-]+/[\w.-]+$') { throw 'Invalid repository name.' }
$keyPath = Read-Host 'Full path to encrypted .p12 signing key outside the project'
if (-not (Test-Path -LiteralPath $keyPath)) {
    & keytool -genkeypair -storetype PKCS12 -keystore $keyPath -alias calculator -keyalg RSA -keysize 3072 -validity 10000
    if ($LASTEXITCODE -ne 0) { throw 'Key generation failed.' }
}
$password = Read-Host 'Signing key password' -AsSecureString
try {
    $plain = [System.Net.NetworkCredential]::new('', $password).Password
    $encoded = [Convert]::ToBase64String([IO.File]::ReadAllBytes($keyPath))
    $encoded | gh secret set ANDROID_KEYSTORE_BASE64 --repo $repo
    if ($LASTEXITCODE -ne 0) { throw 'Could not set keystore secret.' }
    $plain | gh secret set ANDROID_STORE_PASSWORD --repo $repo
    if ($LASTEXITCODE -ne 0) { throw 'Could not set store password.' }
    $plain | gh secret set ANDROID_KEY_PASSWORD --repo $repo
    if ($LASTEXITCODE -ne 0) { throw 'Could not set key password.' }
    'calculator' | gh secret set ANDROID_KEY_ALIAS --repo $repo
    if ($LASTEXITCODE -ne 0) { throw 'Could not set alias.' }
} finally {
    $plain = $encoded = $null
}
Write-Host 'Secrets configured. Back up the encrypted key and password securely.'
