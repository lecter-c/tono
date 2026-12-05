Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\Users\cebba\.gemini\antigravity\scratch\spotify-custom-deck"

' Ensure local server on 127.0.0.1:5173 is listening before opening app
Dim http, isUp
isUp = False
On Error Resume Next
Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
http.setTimeouts 400, 400, 400, 400
http.Open "GET", "http://127.0.0.1:5173/", False
http.Send
If Err.Number = 0 And http.Status >= 200 And http.Status < 500 Then
  isUp = True
End If
On Error GoTo 0

If Not isUp Then
  WshShell.Run "cmd /c npm run preview", 0, False
  WScript.Sleep 1800
End If

WshShell.Run """C:\Program Files\Google\Chrome\Application\chrome.exe"" --app=http://127.0.0.1:5173", 1, False
