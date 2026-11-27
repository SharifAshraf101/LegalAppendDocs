' Starts the app as a standalone window, with no console window.
' The desktop shortcut points here. See launch.mjs (APP_WINDOW mode).
Option Explicit
Dim shell, fso, here, root, script, node
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)

' Packaged folder: this file sits in the root, next to launch.mjs.
' Project folder: it sits in scripts\, one level below the root.
If fso.FileExists(fso.BuildPath(here, "server.js")) Then
  root = here
  script = "launch.mjs"
Else
  root = fso.GetParentFolderName(here)
  script = "scripts\launch.mjs"
End If

' A node.exe shipped inside the folder is preferred over an installed one
node = fso.BuildPath(root, "node.exe")
If Not fso.FileExists(node) Then node = "node"

shell.CurrentDirectory = root
shell.Environment("PROCESS")("APP_WINDOW") = "1"

On Error Resume Next
shell.Run """" & node & """ """ & script & """", 0, False
If Err.Number <> 0 Then
  MsgBox "Node.js is not installed. Install it from https://nodejs.org and try again.", 48, "Annexes"
End If
