# Keyboard agent for the bridge (Windows only).
#
# stdin:  "down" / "up" press or release the key given by -ScanCode, "quit" exits.
# stdout: "toggle" each time the -ToggleVk hotkey is pressed.
#
# Keys are sent as hardware scan codes through SendInput, which DirectInput
# games such as GTA San Andreas accept. The key is always released on exit.

param(
  [int]$ScanCode = 0x11, # W
  [int]$ToggleVk = 0x77  # F8
)

$ErrorActionPreference = 'Stop'

# C# 5 only: Windows PowerShell 5.1 compiles this with the .NET Framework compiler.
Add-Type -TypeDefinition @'
using System;
using System.Collections.Concurrent;
using System.Runtime.InteropServices;
using System.Threading;

public static class PedalKeys {
  [StructLayout(LayoutKind.Sequential)]
  struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }

  [StructLayout(LayoutKind.Sequential)]
  struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }

  [StructLayout(LayoutKind.Explicit)]
  struct INPUTUNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }

  [StructLayout(LayoutKind.Sequential)]
  struct INPUT { public uint type; public INPUTUNION u; }

  [DllImport("user32.dll", SetLastError = true)]
  static extern uint SendInput(uint count, INPUT[] inputs, int size);

  [DllImport("user32.dll")]
  static extern short GetAsyncKeyState(int vk);

  const uint INPUT_KEYBOARD = 1;
  const uint KEYEVENTF_KEYUP = 0x0002;
  const uint KEYEVENTF_SCANCODE = 0x0008;

  public static void Send(int scanCode, bool up) {
    INPUT input = new INPUT();
    input.type = INPUT_KEYBOARD;
    input.u.ki = new KEYBDINPUT();
    input.u.ki.wScan = (ushort)scanCode;
    input.u.ki.dwFlags = KEYEVENTF_SCANCODE | (up ? KEYEVENTF_KEYUP : 0);
    SendInput(1, new INPUT[] { input }, Marshal.SizeOf(typeof(INPUT)));
  }

  public static bool IsDown(int vk) {
    return (GetAsyncKeyState(vk) & 0x8000) != 0;
  }

  // Console.In.ReadLine blocks, so a background thread feeds a queue that the
  // script polls between hotkey checks.
  static readonly ConcurrentQueue<string> lines = new ConcurrentQueue<string>();
  static volatile bool inputClosed;

  public static void StartReadingInput() {
    Thread reader = new Thread(delegate () {
      string line;
      while ((line = Console.In.ReadLine()) != null) lines.Enqueue(line);
      inputClosed = true;
    });
    reader.IsBackground = true;
    reader.Start();
  }

  public static string NextLine() {
    string line;
    return lines.TryDequeue(out line) ? line : null;
  }

  public static bool InputClosed { get { return inputClosed && lines.IsEmpty; } }
}
'@

[PedalKeys]::StartReadingInput()
$isDown = $false
$toggleWasDown = $false

try {
  :main while (-not [PedalKeys]::InputClosed) {
    for ($line = [PedalKeys]::NextLine(); $null -ne $line; $line = [PedalKeys]::NextLine()) {
      $command = $line.Trim()
      if ($command -eq 'quit') { break main }
      if ($command -eq 'down' -and -not $isDown) { [PedalKeys]::Send($ScanCode, $false); $isDown = $true }
      elseif ($command -eq 'up' -and $isDown) { [PedalKeys]::Send($ScanCode, $true); $isDown = $false }
    }

    $toggleDown = [PedalKeys]::IsDown($ToggleVk)
    if ($toggleDown -and -not $toggleWasDown) {
      [Console]::Out.WriteLine('toggle')
      [Console]::Out.Flush()
    }
    $toggleWasDown = $toggleDown
    Start-Sleep -Milliseconds 10
  }
}
finally {
  if ($isDown) { [PedalKeys]::Send($ScanCode, $true) }
}
