@echo off
setlocal EnableDelayedExpansion

:: ==============================================================================
:: BodegaCloud - Script de Restauracion en Base de Datos de Pruebas (Windows)
:: ==============================================================================
:: Restaura un archivo de respaldo en una base de datos de prueba separada (bodegacloud_test).
:: PROTECCION: Impide estrictamente restaurar sobre la base de datos principal de trabajo.
:: ==============================================================================

set "BACKUP_FILE=%~1"
set "TEST_DB_NAME=%~2"

if "%TEST_DB_NAME%"=="" set "TEST_DB_NAME=bodegacloud_test"

if "%BACKUP_FILE%"=="" (
    echo [ERROR] Debes especificar la ruta del archivo de respaldo a restaurar.
    echo Uso: restore_test.bat ^<ruta_archivo_respaldo.sql^> [nombre_bd_pruebas]
    echo Ejemplo: restore_test.bat database\backups\bodegacloud_20261124_014500.sql bodegacloud_test
    exit /b 1
)

if not exist "%BACKUP_FILE%" (
    echo [ERROR] No existe el archivo especificado: %BACKUP_FILE%
    exit /b 1
)

set "SCRIPT_DIR=%~dp0"
set "ROOT_DIR=%SCRIPT_DIR%..\..\"
set "ENV_FILE=%ROOT_DIR%backend\.env"

if not exist "%ENV_FILE%" (
    echo [ERROR] No se encontro el archivo de configuracion: %ENV_FILE%
    exit /b 1
)

:: Detectar herramientas cliente psql/createdb en PATH o en rutas estandar
where psql >nul 2>nul
if !ERRORLEVEL! neq 0 (
    if exist "C:\Program Files\PostgreSQL\18\bin\psql.exe" (
        set "PATH=!PATH!;C:\Program Files\PostgreSQL\18\bin"
    ) else if exist "C:\Program Files\PostgreSQL\17\bin\psql.exe" (
        set "PATH=!PATH!;C:\Program Files\PostgreSQL\17\bin"
    ) else if exist "C:\Program Files\PostgreSQL\16\bin\psql.exe" (
        set "PATH=!PATH!;C:\Program Files\PostgreSQL\16\bin"
    ) else if exist "C:\Program Files\PostgreSQL\15\bin\psql.exe" (
        set "PATH=!PATH!;C:\Program Files\PostgreSQL\15\bin"
    )
)

set "DB_HOST="
set "DB_PORT="
set "DB_PROD_NAME="
set "DB_USER="
set "DB_PASSWORD="

for /f "usebackq tokens=1,* delims==" %%A in ("%ENV_FILE%") do (
    set "KEY=%%A"
    set "VAL=%%B"
    if "!KEY!"=="DB_HOST" set "DB_HOST=!VAL!"
    if "!KEY!"=="DB_PORT" set "DB_PORT=!VAL!"
    if "!KEY!"=="DB_NAME" set "DB_PROD_NAME=!VAL!"
    if "!KEY!"=="DB_USER" set "DB_USER=!VAL!"
    if "!KEY!"=="DB_PASSWORD" set "DB_PASSWORD=!VAL!"
)

if "%DB_HOST%"=="" set "DB_HOST=127.0.0.1"
if "%DB_PORT%"=="" set "DB_PORT=5432"
if "%DB_PROD_NAME%"=="" set "DB_PROD_NAME=bodegacloud"
if "%DB_USER%"=="" set "DB_USER=postgres"

:: ==============================================================================
:: VALIDACION DE SEGURIDAD CRITICA
:: ==============================================================================
if /i "!TEST_DB_NAME!"=="!DB_PROD_NAME!" (
    echo.
    echo [BLOQUEO DE SEGURIDAD] 
    echo No esta permitido restaurar sobre la base de datos de trabajo principal: !DB_PROD_NAME!
    echo El objetivo debe ser una base de datos de pruebas [ej. bodegacloud_test].
    exit /b 1
)

echo ========================================================
echo   BodegaCloud - Restauracion en Entorno de Pruebas
echo ========================================================
echo Archivo origen:  %BACKUP_FILE%
echo Base destino:    %TEST_DB_NAME% [PRUEBAS]
echo Base protegida:  %DB_PROD_NAME% [SIN MODIFICAR]
echo Host / Puerto:   %DB_HOST%:%DB_PORT%
echo Usuario:         %DB_USER%
echo ========================================================

set "PGPASSWORD=%DB_PASSWORD%"

psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -lqt | findstr /i "\<%TEST_DB_NAME%\>" >nul
if %ERRORLEVEL% neq 0 (
    echo Creando base de datos de pruebas: %TEST_DB_NAME%...
    createdb -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -E UTF8 "%TEST_DB_NAME%"
    if !ERRORLEVEL! neq 0 (
        echo [ERROR] No se pudo crear la base de datos de pruebas: %TEST_DB_NAME%
        set "PGPASSWORD="
        exit /b 1
    )
)

echo Ejecutando restauracion en %TEST_DB_NAME%...
psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d "%TEST_DB_NAME%" -f "%BACKUP_FILE%" > "%SCRIPT_DIR%last_restore_log.txt" 2>&1
set "RESTORE_STATUS=%ERRORLEVEL%"

set "PGPASSWORD="

if !RESTORE_STATUS! equ 0 (
    echo.
    echo [EXITO] Base de datos de pruebas restaurada satisfactoriamente en: !TEST_DB_NAME!
    echo La base de datos original [!DB_PROD_NAME!] permanece 100 por ciento intacta.
) else (
    echo.
    echo [AVISO/ERROR] La restauracion finalizo con codigo: !RESTORE_STATUS!
    echo Revisa el registro en: %SCRIPT_DIR%last_restore_log.txt
)

endlocal
