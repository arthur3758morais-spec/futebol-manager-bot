Option Explicit

Dim sh, fso, dir
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)

If BotRodando() Then WScript.Quit 0

sh.CurrentDirectory = dir
sh.Run """" & dir & "\rodar-bot.bat""", 0, False

Function BotRodando()
  Dim svc, procs, p
  BotRodando = False

  On Error Resume Next
  Set svc = GetObject("winmgmts:\\.\root\cimv2")
  Set procs = svc.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name='node.exe'")
  On Error GoTo 0

  If IsNull(procs) Or IsEmpty(procs) Then Exit Function

  For Each p In procs
    If Not IsNull(p.CommandLine) Then
      If InStr(LCase(p.CommandLine), "src\index.js") > 0 Or InStr(LCase(p.CommandLine), "src/index.js") > 0 Then
        BotRodando = True
        Exit Function
      End If
    End If
  Next
End Function
