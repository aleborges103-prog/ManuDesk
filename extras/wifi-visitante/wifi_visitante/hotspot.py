# -*- coding: utf-8 -*-
"""Liga/desliga o Hotspot Movel do Windows (WinRT NetworkOperatorTetheringManager)
usando o Windows PowerShell 5.1, que ja vem em todo Windows 10/11."""
import base64
import json
import os
import subprocess

PS_PRELUDE = r"""
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$ms = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$asOp  = $ms | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asAct = $ms | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function AwaitOp($op, [Type]$t) { $tk = $asOp.MakeGenericMethod($t).Invoke($null, @($op)); [void]$tk.Wait(-1); $tk.Result }
function AwaitAct($a) { $tk = $asAct.Invoke($null, @($a)); [void]$tk.Wait(-1) }
$null = [Windows.Networking.Connectivity.NetworkInformation,Windows.Networking.Connectivity,ContentType=WindowsRuntime]
$null = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager,Windows.Networking.NetworkOperators,ContentType=WindowsRuntime]
$null = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult,Windows.Networking.NetworkOperators,ContentType=WindowsRuntime]
function Get-SharedProfile {
  # Prefere a conexao com fio (Ethernet) que tem internet
  $best = $null
  foreach ($p in [Windows.Networking.Connectivity.NetworkInformation]::GetConnectionProfiles()) {
    try {
      if ($p.IsWlanConnectionProfile -or $p.IsWwanConnectionProfile) { continue }
      if ($p.GetNetworkConnectivityLevel().ToString() -eq 'InternetAccess') { $best = $p; break }
    } catch {}
  }
  if (-not $best) { $best = [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile() }
  if (-not $best) { throw 'SEM_INTERNET' }
  return $best
}
function Out-Json($o) { $o | ConvertTo-Json -Compress -Depth 5 }
"""

PS_ACTIONS = {
    "selftest": r"""
$t = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]
$cap = 'desconhecida'
try { $cp = Get-SharedProfile; $cap = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::GetTetheringCapabilityFromConnectionProfile($cp).ToString() } catch { $cap = 'erro: ' + $_.Exception.Message }
Out-Json @{ ok = $true; type = $t.FullName; capability = $cap }
""",
    "status": r"""
$cp = Get-SharedProfile
$tm = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($cp)
$cl = @()
foreach ($c in $tm.GetTetheringClients()) {
  $names = @(); $ips = @()
  foreach ($h in $c.HostNames) { if ($h.Type.ToString() -eq 'Ipv4') { $ips += $h.CanonicalName } elseif ($h.Type.ToString() -eq 'DomainName') { $names += $h.DisplayName } }
  $cl += @{ mac = $c.MacAddress; names = $names; ips = $ips }
}
$cfg = $tm.GetCurrentAccessPointConfiguration()
Out-Json @{ ok = $true; state = $tm.TetheringOperationalState.ToString(); clients = $cl; count = $tm.ClientCount; max = $tm.MaxClientCount; ssid = $cfg.Ssid; shared = $cp.ProfileName }
""",
    "start": r"""
$cp = Get-SharedProfile
$tm = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($cp)
$R = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult]
if ($tm.TetheringOperationalState.ToString() -eq 'On') { [void](AwaitOp ($tm.StopTetheringAsync()) $R); Start-Sleep -Milliseconds 800 }
$cfg = $tm.GetCurrentAccessPointConfiguration()
$cfg.Ssid = $env:WV_SSID
$cfg.Passphrase = $env:WV_PASS
AwaitAct ($tm.ConfigureAccessPointAsync($cfg))
$r = AwaitOp ($tm.StartTetheringAsync()) $R
Out-Json @{ ok = ($r.Status.ToString() -eq 'Success'); status = $r.Status.ToString(); msg = $r.AdditionalErrorMessage; shared = $cp.ProfileName }
""",
    "stop": r"""
$cp = Get-SharedProfile
$tm = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($cp)
$R = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult]
if ($tm.TetheringOperationalState.ToString() -ne 'Off') { $r = AwaitOp ($tm.StopTetheringAsync()) $R; Out-Json @{ ok = $true; status = $r.Status.ToString() } }
else { Out-Json @{ ok = $true; status = 'JaDesligado' } }
""",
}

STATUS_PT = {
    "Success": "ok",
    "WiFiDeviceOff": "O Wi-Fi do PC esta desligado. Ligue o Wi-Fi (sem conectar em nenhuma rede) e tente de novo.",
    "EntitlementCheckFailure": "O Windows recusou o compartilhamento desta conexao.",
    "OperationInProgress": "O Windows ainda esta ligando/desligando. Aguarde alguns segundos.",
    "BluetoothDeviceOff": "Bluetooth desligado.",
    "NetworkLimitedConnectivity": "A internet do PC esta limitada.",
}


def run_ps(action, env_extra=None, timeout=60):
    script = PS_PRELUDE + PS_ACTIONS[action]
    env = dict(os.environ)
    env.update(env_extra or {})
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    exe = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"),
                       r"System32\WindowsPowerShell\v1.0\powershell.exe")
    if not os.path.exists(exe):
        exe = "powershell.exe"
    try:
        r = subprocess.run([exe, "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
                            "-EncodedCommand", base64.b64encode(script.encode("utf-16-le")).decode()],
                           stdin=subprocess.DEVNULL, capture_output=True, text=True,
                           timeout=timeout, env=env, creationflags=flags, encoding="utf-8", errors="replace")
    except subprocess.TimeoutExpired:
        return {"ok": False, "error": "O Windows demorou demais para responder."}
    out = (r.stdout or "").strip().splitlines()
    for line in reversed(out):
        line = line.strip()
        if line.startswith("{"):
            try:
                return json.loads(line)
            except ValueError:
                pass
    err = (r.stderr or "").strip()
    if "SEM_INTERNET" in err:
        return {"ok": False, "error": "O PC esta sem internet no cabo. Verifique a conexao com o modem."}
    return {"ok": False, "error": err[-500:] or "Falha desconhecida no PowerShell."}


def status():
    return run_ps("status", timeout=30)


def start(ssid, password):
    disable_auto_off()
    r = run_ps("start", {"WV_SSID": ssid, "WV_PASS": password})
    if not r.get("ok") and r.get("status"):
        r["error"] = STATUS_PT.get(r["status"], r["status"]) + (" " + r["msg"] if r.get("msg") else "")
    return r


def stop():
    return run_ps("stop")


def selftest():
    return run_ps("selftest", timeout=60)


def disable_auto_off():
    """Impede o Windows de desligar o hotspot sozinho apos 5 min sem aparelhos."""
    try:
        import winreg
        k = winreg.CreateKeyEx(winreg.HKEY_LOCAL_MACHINE,
                               r"SYSTEM\CurrentControlSet\Services\icssvc\Settings", 0,
                               winreg.KEY_SET_VALUE)
        winreg.SetValueEx(k, "PeerlessTimeoutEnabled", 0, winreg.REG_DWORD, 0)
        winreg.CloseKey(k)
    except Exception:
        pass


def arp_table(prefix="192.168.137."):
    """mac(normalizado) -> ip, a partir do 'arp -a'."""
    out = {}
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        r = subprocess.run(["arp", "-a"], capture_output=True, text=True, timeout=10,
                           creationflags=flags, errors="replace")
        for line in r.stdout.splitlines():
            parts = line.split()
            if len(parts) >= 2 and parts[0].startswith(prefix):
                out[norm_mac(parts[1])] = parts[0]
    except Exception:
        pass
    return out


def norm_mac(m):
    return (m or "").lower().replace("-", ":")
