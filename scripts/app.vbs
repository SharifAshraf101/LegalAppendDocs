' Starts the app as a standalone window, with no console window.
' The desktop shortcut points here. See scripts/launch.mjs (APP_WINDOW mode).
Option Explicit
Dim shell, fso, root
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))

shell.CurrentDirectory = root
shell.Environment("PROCESS")("APP_WINDOW") = "1"

On Error Resume Next
shell.Run "node ""scripts\launch.mjs""", 0, False
If Err.Number <> 0 Then
  MsgBox "Node.js is not installed. Install it from https://nodejs.org and try again.", 48, "Annexes"
End If
