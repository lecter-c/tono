@echo off
title Tono Kurulum
echo.
echo   Tono tek tikla kuruluyor...
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/lecter-c/tono/master/install.ps1 | iex"
if errorlevel 1 (
  echo.
  echo   Kurulum sirasinda bir hata olustu. Internet baglantinizi kontrol edin.
  pause
)
