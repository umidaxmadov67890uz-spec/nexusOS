type Token =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '%' }
  | { type: 'paren'; value: '(' | ')' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');

  while (i < cleaned.length) {
    const ch = cleaned[i]!;
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i]!)) {
        if (cleaned[i] === '.') dotCount += 1;
        if (dotCount > 1) throw new Error('Noto‘g‘ri o‘nlik son');
        numStr += cleaned[i];
        i += 1;
      }
      if (numStr === '.') throw new Error('Noto‘g‘ri son');
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error('Son chegaradan chiqdi');
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%') {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i += 1;
      continue;
    }
    throw new Error(`Yaroqsiz belgi: ${ch}`);
  }
  return tokens;
}

/**
 * Safe recursive-descent math expression evaluator (no eval / Function).
 */
export function evaluateMathExpression(expr: string): number {
  const tokens = tokenize(expr);
  if (tokens.length === 0) throw new Error('Bo‘sh ifoda');
  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseTerm();
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePostfix();
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        consume();
        const right = parsePostfix();
        if (tok.value === '/') {
          if (right === 0) throw new Error('Nolga bo‘lish mumkin emas');
          left /= right;
        } else {
          left *= right;
        }
      } else {
        break;
      }
    }
    return left;
  };

  const parsePostfix = (): number => {
    let val = parseUnary();
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && tok.value === '%') {
        consume();
        val = val / 100;
      } else {
        break;
      }
    }
    return val;
  };

  const parseUnary = (): number => {
    const tok = peek();
    if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = consume();
    if (!tok) throw new Error('Ifoda tugallanmagan');
    if (tok.type === 'num') return tok.value;
    if (tok.type === 'paren' && tok.value === '(') {
      const val = parseExpression();
      const close = consume();
      if (close?.type !== 'paren' || close.value !== ')') {
        throw new Error('Qavs yopilmagan');
      }
      return val;
    }
    throw new Error('Sintaksis xatosi');
  };

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Kutilmagan belgi');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Natija aniqlanmadi');
  }
  return Math.round(result * 1e12) / 1e12;
}

export function formatCalcNumber(num: number): string {
  if (!Number.isFinite(num)) return 'Xato';
  const rounded = Math.round(num * 1e10) / 1e10;
  return String(rounded);
}
