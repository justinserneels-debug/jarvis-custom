@echo off
setlocal EnableExtensions
title JARVIS Custom - Uninstall Desktop Edition
color 0B
echo.
echo  ================================================
echo       JARVIS CUSTOM - WINDOWS UNINSTALLER
echo  ================================================
echo.

set "APPDIR=%LOCALAPPDATA%\Programs\JARVISCustom"
set "UNINSTALLER=%APPDIR%\unins000.exe"
set "UNINSTALLDATA=%APPDIR%\unins000.dat"

if not exist "%UNINSTALLER%" (
  echo ERROR: The JARVIS Desktop Edition uninstaller was not found.
  echo Expected: "%UNINSTALLER%"
  echo.
  echo If you installed the browser edition, this is not its uninstaller.
  echo If you installed the source ZIP version, use UNINSTALL JARVIS.cmd instead.
  goto :fail
)
if not exist "%UNINSTALLDATA%" (
  echo ERROR: Inno Setup uninstall data is missing.
  echo No files were changed.
  goto :fail
)

echo This will open the built-in Inno Setup uninstaller for JARVIS Custom.
echo.
echo The program files and JARVIS shortcuts will be removed.
echo Personal data folders such as memory, logs and plugins are configured
echo to remain in the install directory. Review or back them up yourself.
echo Python and other separately installed software will NOT be removed.
echo.
choice /C YN /N /M "Continue with uninstall? [Y/N] "
if errorlevel 2 goto :cancel
if errorlevel 1 goto :run

:run
echo.
echo Starting the JARVIS uninstaller...
start "JARVIS Custom Uninstaller" "%UNINSTALLER%"
if errorlevel 1 goto :fail
exit /b 0

:cancel
echo.
echo Cancelled. No changes were made.
pause
exit /b 0

:fail
echo.
echo Uninstall could not be started. No extra files were deleted by this tool.
pause
exit /b 1
