# Starts Scriptorium on Windows the way someone does (run.bat), from a folder with spaces and brackets in its name, makes a
# story, reads it, deletes it. GitHub's Windows check runs it (.github/workflows/windows.yml), on a stories folder of its own.
$ErrorActionPreference = "Stop"
$temp = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { $env:TEMP }
$app = Join-Path $temp "Scriptorium (it's a copy)"
$stories = Join-Path $temp "start check stories"
New-Item -ItemType Directory -Force $app, $stories | Out-Null
foreach ($part in "run.bat", "src", "static", "user-additional-features") { Copy-Item -Recurse -Force $part $app }
$env:SCRIPTORIUM_DATA_DIR = $stories
$env:SCRIPTORIUM_WRITER = "Tester"
$log = Join-Path $temp "start-check.log"
$server = Start-Process cmd.exe -ArgumentList '/d', '/c', 'call', "`"$app\run.bat`"", '--port', '0', '--no-open' -PassThru -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError "$log.err"
try {
    $link = $null
    for ($i = 0; $i -lt 90 -and -not $link; $i++) {
        Start-Sleep 1
        $said = "$(Get-Content $log -Raw -ErrorAction SilentlyContinue)"   # (in quotes: nothing said yet is then "", where [string](…) stays null and Match refuses it)
        $link = [regex]::Match($said, ':(\d+)/\?t=([\w-]+)')
        if (-not $link.Success) { $link = $null; if ($server.HasExited) { break } }
    }
    if (-not $link) { throw "Scriptorium didn't start" }
    if ("$(Get-Content "$log.err" -Raw -ErrorAction SilentlyContinue)" -match "invalid flag") { throw "find-java.bat could not ask javac for its version" }
    $port = $link.Groups[1].Value
    $base = "http://127.0.0.1:$port"
    $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $session.Cookies.Add((New-Object System.Net.Cookie("tl$port", $link.Groups[2].Value, "/", "127.0.0.1")))
    $who = @{ WebSession = $session; Headers = @{ "X-TL" = "1" }; UseBasicParsing = $true }
    $home1 = (Invoke-WebRequest "$base/" @who).Content
    if ($home1 -notmatch "Recycle Bin") { throw "the stories screen doesn't speak of the Recycle Bin" }
    $made = Invoke-RestMethod "$base/api/stories" -Method Post @who -Body '{"title":"Con"}'
    if ($made.open -ne "con-story") { throw "a story called Con got the folder $($made.open)" }
    $page = (Invoke-WebRequest "$base/story/con-story/chart" @who).Content
    if ($page -notmatch "Ctrl\+Shift\+X" -or $page -match "\u2318") { throw "the story page doesn't say the keys as Windows does" }   # (keys that can be changed, as Undo's, are written by the page itself)
    $gone = Invoke-RestMethod "$base/api/stories/con-story" -Method Delete @who
    if (-not $gone.ok -or (Test-Path (Join-Path $stories "con-story"))) { throw "the story could not be deleted" }
    Write-Host "::notice title=Started on Windows::run.bat built and started Scriptorium; a story was made, opened and deleted."
} catch {
    $said = ((Get-Content $log, "$log.err" -ErrorAction SilentlyContinue | Select-Object -Last 20) -join "%0A")
    Write-Host "::error title=Starting on Windows::$($_.Exception.Message)%0A$said"
    exit 1
} finally {
    taskkill /pid $server.Id /T /F 2>$null | Out-Null
    $global:LASTEXITCODE = 0
}

# Item 30: an add-on on its own, started with its start.bat as someone does: Scriptorium as only the scene board, on a free port,
# with its stories in the add-on's own user-data\ folder.
$tool = Join-Path $app "user-additional-features\scene-board"
$log2 = Join-Path $temp "addon-start-check.log"
$env:NO_OPEN = "1"
Remove-Item Env:SCRIPTORIUM_DATA_DIR
$alone = Start-Process cmd.exe -ArgumentList '/d', '/c', 'call', "`"$tool\start.bat`"", '0' -PassThru -WindowStyle Hidden -RedirectStandardOutput $log2 -RedirectStandardError "$log2.err"
try {
    $link = $null
    for ($i = 0; $i -lt 90 -and -not $link; $i++) {
        Start-Sleep 1
        $said = "$(Get-Content $log2 -Raw -ErrorAction SilentlyContinue)"
        $link = [regex]::Match($said, ':(\d+)/\?t=([\w-]+)')
        if (-not $link.Success) { $link = $null; if ($alone.HasExited) { break } }
    }
    if (-not $link) { throw "the scene board's start.bat didn't start Scriptorium" }
    $port = $link.Groups[1].Value
    $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $session.Cookies.Add((New-Object System.Net.Cookie("tl$port", $link.Groups[2].Value, "/", "127.0.0.1")))
    $page = (Invoke-WebRequest "http://127.0.0.1:$port/" -WebSession $session -Headers @{ "X-TL" = "1" } -UseBasicParsing).Content
    if ($page -notmatch '"tool": "scenes"') { throw "start.bat did not open the scene board on its own" }
    if (-not (Test-Path (Join-Path $tool "user-data\example-story\data.json"))) { throw "the example story is not in the add-on's user-data folder" }
    Write-Host "::notice title=An add-on on its own on Windows::the scene board's start.bat started Scriptorium as only that tool, with its stories in its own folder."
} catch {
    $said = ((Get-Content $log2, "$log2.err" -ErrorAction SilentlyContinue | Select-Object -Last 20) -join "%0A")
    Write-Host "::error title=An add-on on its own on Windows::$($_.Exception.Message)%0A$said"
    exit 1
} finally {
    taskkill /pid $alone.Id /T /F 2>$null | Out-Null
    $global:LASTEXITCODE = 0
}
