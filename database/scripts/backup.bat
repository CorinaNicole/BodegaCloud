@echo off
setlocal EnableDelayedExpansion

:: ==============================================================================
:: BodegaCloud - Script de Respaldo Automatizado de PostgreSQL (Windows)
:: ==============================================================================
:: Genera un volcado completo de la base de datos con marca de tiempo.
:: No expone contrasenas en pantalla y valida el resultado de pg_dump.
:: ==============================================================================

set "SCRIPT_DIR=%~dp0"
set "ROOT_DIR=%SCRIPT_DIR%..\..\"
set "ENV_FILE=%ROOT_DIR%backend\.env"
set "BACKUP_DIR=%ROOT_DIR%database\backups"

if not exist "%ENV_FILE%" (
    echo [ERROR] No se encontro el archivo de variables de entorno: %ENV_FILE%
    exit /b 1
)

if not exist "%BACKUP_DIR%" (
    mkdir "%BACKUP_DIR%"
)

:: Detectar pg_dump en PATH o en rutas estandar de instalacion de PostgreSQL
where pg_dump >nul 2>nul
if !ERRORLEVEL! neq 0 (
    if exist "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" (
        set "PATH=!PATH!;C:\Program Files\PostgreSQL\18\bin"
    ) else if exist "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" (
        set "PATH=!PATH!;C:\Program Files\PostgreSQL\17\bin"
    ) else if exist "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe" (
        set "PATH=!PATH!;C:\Program Files\PostgreSQL\16\bin"
    ) else if exist "C:\Program Files\PostgreSQL\15\bin\pg_dump.exe" (
        set "PATH=!PATH!;C:\Program Files\PostgreSQL\15\bin"
    )
)

set "DB_HOST="
set "DB_PORT="
set "DB_NAME="
set "DB_USER="
set "DB_PASSWORD="

for /f "usebackq tokens=1,* delims==" %%A in ("%ENV_FILE%") do (
    set "KEY=%%A"
    set "VAL=%%B"
    if "!KEY!"=="DB_HOST" set "DB_HOST=!VAL!"
    if "!KEY!"=="DB_PORT" set "DB_PORT=!VAL!"
    if "!KEY!"=="DB_NAME" set "DB_NAME=!VAL!"
    if "!KEY!"=="DB_USER" set "DB_USER=!VAL!"
    if "!KEY!"=="DB_PASSWORD" set "DB_PASSWORD=!VAL!"
)

if "%DB_HOST%"=="" set "DB_HOST=127.0.0.1"
if "%DB_PORT%"=="" set "DB_PORT=5432"
if "%DB_NAME%"=="" set "DB_NAME=bodegacloud"
if "%DB_USER%"=="" set "DB_USER=postgres"

for /f "usebackq tokens=*" %%T in (`powershell -NoProfile -Command "Get-Date -Format 'yyyyMMdd_HHmmss'"`) do (
    set "TIMESTAMP=%%T"
)

set "BACKUP_FILE=%BACKUP_DIR%\bodegacloud_%TIMESTAMP%.sql"

echo ========================================================
echo   BodegaCloud - Respaldo de Base de Datos
echo ========================================================
echo Host:       %DB_HOST%:%DB_PORT%
echo Base datos: %DB_NAME%
echo Usuario:    %DB_USER%
echo Destino:    %BACKUP_FILE%
echo --------------------------------------------------------

set "PGPASSWORD=%DB_PASSWORD%"

pg_dump -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -F p -b --no-owner --no-acl %DB_NAME% > "%BACKUP_FILE%" 2> "%BACKUP_DIR%\last_backup_log.txt"
set "DUMP_STATUS=%ERRORLEVEL%"

set "PGPASSWORD="

if !DUMP_STATUS! equ 0 (
    echo.
    echo [EXITO] Respaldo de base de datos generado correctamente.
    for %%F in ("%BACKUP_FILE%") do echo Archivo SQL: %%~nxF [%%~zF bytes]
    echo Ubicacion: %BACKUP_FILE%

    rem Respaldo complementario de imagenes personalizadas de productos
    if exist "%ROOT_DIR%backend\uploads" (
        set "UPLOADS_ZIP=%BACKUP_DIR%\bodegacloud_uploads_%TIMESTAMP%.zip"
        powershell -NoProfile -Command "if (Test-Path '%ROOT_DIR%backend\uploads\*') { Compress-Archive -Path '%ROOT_DIR%backend\uploads\*' -DestinationPath '!UPLOADS_ZIP!' -Force }" >nul 2>nul
        if exist "!UPLOADS_ZIP!" (
            for %%Z in ("!UPLOADS_ZIP!") do echo Archivo Imagenes: %%~nxZ [%%~zZ bytes]
        )
    )
) else (
    echo.
    echo [ERROR] Ocurrio un error al generar el respaldo con pg_dump [Codigo: !DUMP_STATUS!].
    echo Revisa el registro de errores en: %BACKUP_DIR%\last_backup_log.txt
    if exist "%BACKUP_FILE%" del "%BACKUP_FILE%"
    exit /b !DUMP_STATUS!
)

endlocal
