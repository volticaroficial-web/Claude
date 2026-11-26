#!/usr/bin/env python3
"""Desativa o bounce (rubber-band) vertical do WKWebView no app iOS.

Sem isso, puxar a tela para baixo arrasta o documento inteiro: o cabecalho
fixo desce junto e a area da status bar (hora/bateria) fica exposta.
Roda no CI depois de `cap sync ios`. Idempotente.
"""
import re
from pathlib import Path

MARKER = "VOLTICAR_DISABLE_BOUNCE"
p = Path("ios/App/App/AppDelegate.swift")
s = p.read_text()

if MARKER in s:
    print("AppDelegate ja possui o patch de bounce")
    raise SystemExit(0)

helper = (
    "\n    // " + MARKER + " - desativa o bounce vertical do WKWebView.\n"
    "    func applicationDidBecomeActive(_ application: UIApplication) {\n"
    "        DispatchQueue.main.async {\n"
    "            guard let vc = self.window?.rootViewController as? CAPBridgeViewController,\n"
    "                  let wv = vc.webView else { return }\n"
    "            // Gesto nativo de voltar arrastando da borda esquerda.\n"
    "            wv.allowsBackForwardNavigationGestures = true\n"
    "            let sv = wv.scrollView\n"
    "            sv.bounces = false\n"
    "            sv.alwaysBounceVertical = false\n"
    "            sv.contentInsetAdjustmentBehavior = .never\n"
    "        }\n"
    "    }\n"
)

s = re.sub(
    r"\n[ \t]*func applicationDidBecomeActive\(_ application: UIApplication\) \{[\s\S]*?\n[ \t]*\}\n",
    "\n",
    s,
    count=1,
)

idx = s.rindex("}")
s = s[:idx] + helper + s[idx:]
p.write_text(s)
print("AppDelegate patched: WKWebView bounce desativado")