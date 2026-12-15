# Ejecutar con PowerShell 7 desde una terminal normal.
param(
    [string]$MySqlBin = 'C:\Program Files\MySQL\MySQL Server 8.4\bin',
    [string]$CanalNavegador = 'msedge'
)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $raiz 'backend'
$frontend = Join-Path $raiz 'frontend'
$node = (Get-Command node.exe -ErrorAction Stop).Source
$java = Join-Path $env:JAVA_HOME 'bin\java.exe'
$mysql = Join-Path $MySqlBin 'mysql.exe'
$mysqlAdmin = Join-Path $MySqlBin 'mysqladmin.exe'
$mysqld = Join-Path $MySqlBin 'mysqld.exe'
foreach ($archivo in @($java, $mysql, $mysqlAdmin, $mysqld)) {
    if (-not (Test-Path -LiteralPath $archivo -PathType Leaf)) {
        throw "Ejecutable no encontrado: $archivo"
    }
}
if (-not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules\playwright-core\package.json'))) {
    throw 'Ejecuta npm.cmd ci desde frontend antes de iniciar las pruebas.'
}

$id = [Guid]::NewGuid().ToString('N')
$evidencia = Join-Path $raiz ".local\pruebas\$id"
New-Item -ItemType Directory -Path $evidencia | Out-Null
Write-Host "Resultados en $evidencia"
$procesos = [System.Collections.Generic.List[System.Diagnostics.Process]]::new()
$variables = @('Path','SPRING_PROFILES_ACTIVE','TUPA_HOST','TUPA_PORT','TUPA_DB_URL','TUPA_DB_USER',
    'TUPA_DB_PASSWORD','TUPA_ADJUNTOS_DIR','TUPA_COOKIE_SECURE','TUPA_DEMO_PASSWORD','TUPA_MESA_DEMO_PASSWORD',
    'TUPA_OFICINA_DEMO_PASSWORD','TUPA_ADMIN_DEMO_PASSWORD','TUPA_API_TARGET','TUPA_TEST_WEB','TUPA_TEST_NAVEGADOR')
$originales = @{}
foreach ($nombre in $variables) { $originales[$nombre] = [Environment]::GetEnvironmentVariable($nombre, 'Process') }
$directorioTemporal = [System.IO.Path]::GetTempPath().TrimEnd('\')
$temporalPruebas = Join-Path $directorioTemporal "tupa-pruebas-$id"
$datos = Join-Path $temporalPruebas 'mysql'
$db = $null
$puertoDb = $null

function PuertoDisponible {
    $sonda = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
    $sonda.Start()
    try { return $sonda.LocalEndpoint.Port } finally { $sonda.Stop() }
}

function Iniciar($nombre, $exe, $argumentos, $directorio) {
    $proceso = Start-Process -FilePath $exe -ArgumentList $argumentos -WorkingDirectory $directorio -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $evidencia "$nombre.out") -RedirectStandardError (Join-Path $evidencia "$nombre.err")
    $procesos.Add($proceso)
    return $proceso
}

function EsperarPuerto($puerto, $proceso, $nombre) {
    $limite = [DateTime]::UtcNow.AddSeconds(60)
    while ([DateTime]::UtcNow -lt $limite -and -not $proceso.HasExited) {
        $sonda = [System.Net.Sockets.TcpClient]::new()
        try {
            $conexion = $sonda.ConnectAsync('127.0.0.1', $puerto)
            if ($conexion.Wait(400) -and $sonda.Connected) { return }
        } catch {
        } finally {
            $sonda.Dispose()
        }
        Start-Sleep -Milliseconds 250
    }
    throw "$nombre no respondió en el puerto de prueba $puerto. Revisa los registros de $evidencia."
}

try {
    $env:Path = (Join-Path $env:JAVA_HOME 'bin') + ';' + $env:Path
    Push-Location $backend
    try {
        .\mvnw.cmd -B -ntp package 2>&1 | Tee-Object -FilePath (Join-Path $evidencia 'maven.log')
        if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación del backend.' }
    } finally { Pop-Location }
    Push-Location $frontend
    try {
        npm.cmd run build 2>&1 | Tee-Object -FilePath (Join-Path $evidencia 'frontend.log')
        if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación del frontend.' }
    } finally { Pop-Location }

    $jar = @(Get-ChildItem -LiteralPath (Join-Path $backend 'target') -Filter 'tupa-*.jar' -File)
    if ($jar.Count -ne 1) { throw 'Se esperaba un solo JAR de TUPA en backend/target.' }
    $puertoDb = PuertoDisponible
    $puertoApi = PuertoDisponible
    $puertoWeb = PuertoDisponible
    $puertos = @($puertoDb, $puertoApi, $puertoWeb)
    if (@($puertos | Select-Object -Unique).Count -ne 3) {
        throw 'Coincidieron dos puertos de prueba. Vuelve a ejecutar la suite.'
    }

    # Instancia efímera de MySQL con acceso restringido a esta máquina.
    New-Item -ItemType Directory -Path $temporalPruebas | Out-Null
    & $mysqld --no-defaults --initialize-insecure "--datadir=$datos" --console 2>&1 |
        Set-Content -LiteralPath (Join-Path $evidencia 'mysql-inicializacion.log')
    if ($LASTEXITCODE -ne 0) { throw 'Falló la inicialización temporal de MySQL.' }
    $db = Iniciar 'mysql' $mysqld "--no-defaults --datadir=`"$datos`" --bind-address=127.0.0.1 --port=$puertoDb --mysqlx=OFF --console" $raiz
    EsperarPuerto $puertoDb $db 'MySQL'

    $claveMySql = [Guid]::NewGuid().ToString('N')
    $sql = "CREATE DATABASE tupa_pruebas CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"
    $sql += " CREATE USER 'tupa_pruebas'@'localhost' IDENTIFIED BY '$claveMySql';"
    $sql += " GRANT ALL PRIVILEGES ON tupa_pruebas.* TO 'tupa_pruebas'@'localhost';"
    $sql | & $mysql --no-defaults --protocol=TCP --connect-timeout=5 -h 127.0.0.1 -P $puertoDb -u root --skip-password
    if ($LASTEXITCODE -ne 0) { throw 'Falló la creación de la base temporal.' }

    $env:SPRING_PROFILES_ACTIVE = 'dev'
    $env:TUPA_HOST = '127.0.0.1'
    $env:TUPA_PORT = [string]$puertoApi
    $env:TUPA_DB_URL = "jdbc:mysql://127.0.0.1:$puertoDb/tupa_pruebas"
    $env:TUPA_DB_USER = 'tupa_pruebas'
    $env:TUPA_DB_PASSWORD = $claveMySql
    $env:TUPA_ADJUNTOS_DIR = Join-Path $temporalPruebas 'adjuntos'
    $env:TUPA_COOKIE_SECURE = 'false'
    $env:TUPA_DEMO_PASSWORD = [Guid]::NewGuid().ToString('N')
    $env:TUPA_MESA_DEMO_PASSWORD = [Guid]::NewGuid().ToString('N')
    $env:TUPA_OFICINA_DEMO_PASSWORD = [Guid]::NewGuid().ToString('N')
    $env:TUPA_ADMIN_DEMO_PASSWORD = [Guid]::NewGuid().ToString('N')
    $env:TUPA_API_TARGET = "http://127.0.0.1:$puertoApi"
    $env:TUPA_TEST_WEB = "http://127.0.0.1:$puertoWeb"
    $env:TUPA_TEST_NAVEGADOR = $CanalNavegador

    $argumentosApi = @(
        "-jar `"$($jar[0].FullName)`""
        '--spring.profiles.active=dev'
        '--server.address=127.0.0.1'
        "--server.port=$puertoApi"
        "--spring.datasource.url=$env:TUPA_DB_URL"
        '--spring.datasource.username=tupa_pruebas'
        '--spring.datasource.password=${TUPA_DB_PASSWORD}'
        "--spring.flyway.url=$env:TUPA_DB_URL"
        '--spring.flyway.user=tupa_pruebas'
        '--spring.flyway.password=${TUPA_DB_PASSWORD}'
        '--spring.flyway.default-schema=tupa_pruebas'
        '--spring.flyway.schemas=tupa_pruebas'
        '--spring.flyway.locations=classpath:db/migration,classpath:db/demo'
        "--tupa.adjuntos.directorio=`"$env:TUPA_ADJUNTOS_DIR`""
    ) -join ' '
    $api = Iniciar 'api' $java $argumentosApi $backend
    EsperarPuerto $puertoApi $api 'API'
    Invoke-WebRequest "$env:TUPA_API_TARGET/api/procedimientos" -TimeoutSec 10 | Out-Null
    $web = Iniciar 'vite' $node "node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port $puertoWeb --strictPort" $frontend
    EsperarPuerto $puertoWeb $web 'Vite'

    & $node --test --test-reporter tap (Join-Path $frontend 'pruebas\integracion.test.mjs') 2>&1 |
        Tee-Object -FilePath (Join-Path $evidencia 'resultado.tap')
    if ($LASTEXITCODE -ne 0) { throw "La suite falló. Revisa $evidencia." }
} finally {
    foreach ($proceso in $procesos) {
        if ($proceso -ne $db -and -not $proceso.HasExited) {
            Stop-Process -Id $proceso.Id -ErrorAction SilentlyContinue
            [void]$proceso.WaitForExit(5000)
        }
    }
    if ($db -and -not $db.HasExited) {
        & $mysqlAdmin --no-defaults --protocol=TCP --connect-timeout=3 --shutdown-timeout=5 -h 127.0.0.1 -P $puertoDb -u root --skip-password shutdown
        if (-not $db.HasExited -and -not $db.WaitForExit(5000)) {
            Stop-Process -Id $db.Id -ErrorAction SilentlyContinue
            [void]$db.WaitForExit(5000)
        }
    }
    foreach ($nombre in $variables) {
        [Environment]::SetEnvironmentVariable($nombre, $originales[$nombre], 'Process')
    }
    if ((-not $db -or $db.HasExited) -and (Test-Path -LiteralPath $temporalPruebas)) {
        $temporal = Get-Item -LiteralPath $temporalPruebas
        if ($temporal.Parent.FullName -eq $directorioTemporal -and $temporal.Name -eq "tupa-pruebas-$id" -and
            -not $temporal.Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) {
            Remove-Item -LiteralPath $temporal.FullName -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}
