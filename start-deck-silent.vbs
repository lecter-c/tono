Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\Users\cebba\.gemini\antigravity\scratch\spotify-custom-deck"
WshShell.Run "cmd /c npm run preview", 0, False
