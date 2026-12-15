@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist token.txt (
  echo Создай файл token.txt рядом с этим файлом и вставь в него токен бота MAX.
  echo Токен: business.max.ru - Чат-боты - ... - Настройки.
  pause
  exit /b 1
)
rem На этом ПК корневой сертификат прокси не установлен в хранилище Node —
rem отключаем проверку сертификата только для локального запуска бота.
set NODE_TLS_REJECT_UNAUTHORIZED=0
node src\index.js
pause
