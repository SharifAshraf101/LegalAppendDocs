@echo off
echo Installing dependencies...
call npm install
echo.
echo Starting development server...
call npm run dev
echo.
echo Server running at http://localhost:3000
pause