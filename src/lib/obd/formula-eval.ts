// =============================================================================
// Avaliador SEGURO de fórmulas OBD-II (estilo Torque/SAE J1979).
// -----------------------------------------------------------------------------
// Aceita expressões usando bytes A..H (e índices BIT0..BIT7 de A), constantes
// numéricas e operadores +, -, *, /, parênteses. Sem funções, sem nomes, sem
// `eval()` — parser de tokens + Shunting-Yard manual.
//
// Aceito:    "A*0.1 - 40"   "(A*256 + B) / 4"   "A & 0x7F" (não suportado)
// Rejeitado: nomes/letras fora de A..H, `^`, `**`, `%`, `&`, `|`, `;`, strings,
//            chamadas de função.
//
// Regras de segurança:
//   - Whitelist de caracteres (já é o CHECK do banco).
//   - Limite de 80 chars (CHECK do banco) — defensivo, repetido aqui.
//   - Profundidade máx. 32 parênteses (anti-DoS).
// =============================================================================

const ALLOWED_RE = /^[A-H0-9.+\-*/() ]+$/;
const MAX_LEN = 80;
const MAX_PAREN_DEPTH = 32;

export type FormulaCompileResult =
  | { ok: true; evaluate: (bytes: number[]) => number | null; tokens: string[] }
  | { ok: false; error: string };

type Token =
  | { type: "num"; value: number }
  | { type: "var"; name: string } // A..H
  | { type: "op"; value: "+" | "-" | "*" | "/" }
  | { type: "lparen" }
  | { type: "rparen" };

function tokenize(expr: string): Token[] | string {
  const tokens: Token[] = [];
  let i = 0;
  let lastWasOperand = false;
  let parenDepth = 0;
  while (i < expr.length) {
    const c = expr[i];
    if (c === " ") { i++; continue; }
    if (c >= "A" && c <= "H") {
      tokens.push({ type: "var", name: c });
      lastWasOperand = true;
      i++;
      continue;
    }
    if ((c >= "0" && c <= "9") || c === ".") {
      let j = i + 1;
      while (j < expr.length && /[0-9.]/.test(expr[j])) j++;
      const numStr = expr.slice(i, j);
      const n = Number(numStr);
      if (!Number.isFinite(n)) return `Número inválido: ${numStr}`;
      tokens.push({ type: "num", value: n });
      lastWasOperand = true;
      i = j;
      continue;
    }
    if (c === "+" || c === "-" || c === "*" || c === "/") {
      // Unário: trata -X como (0 - X) e +X como (0 + X).
      if (!lastWasOperand && (c === "-" || c === "+")) {
        tokens.push({ type: "num", value: 0 });
      }
      tokens.push({ type: "op", value: c });
      lastWasOperand = false;
      i++;
      continue;
    }
    if (c === "(") {
      parenDepth++;
      if (parenDepth > MAX_PAREN_DEPTH) return "Excesso de parênteses.";
      tokens.push({ type: "lparen" });
      lastWasOperand = false;
      i++;
      continue;
    }
    if (c === ")") {
      if (parenDepth === 0) return "Parêntese ) sem abertura.";
      parenDepth--;
      tokens.push({ type: "rparen" });
      lastWasOperand = true;
      i++;
      continue;
    }
    return `Caractere inválido: '${c}'`;
  }
  if (parenDepth !== 0) return "Parênteses não balanceados.";
  return tokens;
}

function toRpn(tokens: Token[]): Token[] | string {
  const out: Token[] = [];
  const stack: Token[] = [];
  const prec: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2 };
  for (const t of tokens) {
    if (t.type === "num" || t.type === "var") out.push(t);
    else if (t.type === "op") {
      while (stack.length) {
        const top = stack[stack.length - 1];
        if (top.type === "op" && prec[top.value] >= prec[t.value]) out.push(stack.pop()!);
        else break;
      }
      stack.push(t);
    } else if (t.type === "lparen") stack.push(t);
    else if (t.type === "rparen") {
      while (stack.length && stack[stack.length - 1].type !== "lparen") out.push(stack.pop()!);
      if (!stack.length) return "Parênteses não balanceados.";
      stack.pop();
    }
  }
  while (stack.length) {
    const top = stack.pop()!;
    if (top.type === "lparen" || top.type === "rparen") return "Parênteses não balanceados.";
    out.push(top);
  }
  return out;
}

const BYTE_INDEX: Record<string, number> = { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5, G: 6, H: 7 };

export function compileFormula(expr: string): FormulaCompileResult {
  if (!expr || expr.length === 0) return { ok: false, error: "Fórmula vazia." };
  if (expr.length > MAX_LEN) return { ok: false, error: `Fórmula maior que ${MAX_LEN} chars.` };
  if (!ALLOWED_RE.test(expr)) return { ok: false, error: "Caracteres não permitidos." };

  const tokens = tokenize(expr);
  if (typeof tokens === "string") return { ok: false, error: tokens };
  if (!tokens.length) return { ok: false, error: "Fórmula vazia." };

  const rpn = toRpn(tokens);
  if (typeof rpn === "string") return { ok: false, error: rpn };

  const tokenStrings = rpn.map((t) =>
    t.type === "num" ? String(t.value) : t.type === "var" ? t.name : t.type === "op" ? t.value : "",
  );

  return {
    ok: true,
    tokens: tokenStrings,
    evaluate: (bytes: number[]): number | null => {
      const stack: number[] = [];
      for (const t of rpn) {
        if (t.type === "num") stack.push(t.value);
        else if (t.type === "var") {
          const idx = BYTE_INDEX[t.name];
          if (idx === undefined || idx >= bytes.length) return null;
          const v = bytes[idx];
          if (typeof v !== "number" || !Number.isFinite(v)) return null;
          stack.push(v);
        } else if (t.type === "op") {
          if (stack.length < 2) return null;
          const b = stack.pop()!;
          const a = stack.pop()!;
          let r: number;
          switch (t.value) {
            case "+": r = a + b; break;
            case "-": r = a - b; break;
            case "*": r = a * b; break;
            case "/":
              if (b === 0) return null;
              r = a / b; break;
          }
          if (!Number.isFinite(r)) return null;
          stack.push(r);
        }
      }
      if (stack.length !== 1) return null;
      const out = stack[0];
      return Number.isFinite(out) ? out : null;
    },
  };
}
