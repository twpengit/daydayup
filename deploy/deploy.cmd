@echo off
setlocal
cd /d "%~dp0"
set "dest=ubuntu@124.220.190.67"
set "pkg=shiti-%RANDOM%-%RANDOM%"
set "digest=78eef1586bafc5ced77a5752837b07ed9ee42739b1e5367f309e6d95b1648b90"
set "opts=-o ConnectTimeout=15"
if not "%~1"=="" set opts=-o ConnectTimeout=15 -o IdentitiesOnly=yes -i "%~f1"
scp %opts% shiti.tar.gz %dest%:%pkg%.tar.gz
if errorlevel 1 goto failure
ssh -t %opts% %dest% "set -e; echo '%digest%  %pkg%.tar.gz' | sha256sum -c -; mkdir -m 700 %pkg%; tar -xzf %pkg%.tar.gz -C %pkg%; sudo bash %pkg%/shiti/install.sh"
if errorlevel 1 goto failure
echo Deployment complete. https://124.220.190.67/
pause
exit /b 0
:failure
echo Deployment failed. Check the error above.
pause
exit /b 1
