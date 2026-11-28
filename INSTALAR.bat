@echo off
title Publicador Metricool - Instalacion
echo.
echo  ============================================
echo    PUBLICADOR METRICOOL - INSTALACION
echo  ============================================
echo.
echo  Esto prepara todo en esta PC. Puede tardar
echo  unos minutos. No cierres esta ventana.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\instalar.ps1"
echo.
echo  ============================================
echo    FIN. Revisa los mensajes de arriba.
echo  ============================================
pause
