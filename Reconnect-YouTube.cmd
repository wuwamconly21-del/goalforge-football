@echo off
setlocal
cd /d "%~dp0"
echo Select the Google Desktop OAuth client JSON for NelyxGaming.
set "client="
for /f "delims=" %%F in ('powershell.exe -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $d=New-Object System.Windows.Forms.OpenFileDialog; $d.Filter='OAuth JSON (*.json)|*.json'; if($d.ShowDialog() -eq 'OK'){$d.FileName}"') do set "client=%%F"
if not defined client exit /b 1
node automation/youtube/authorize.mjs "%client%"
pause
