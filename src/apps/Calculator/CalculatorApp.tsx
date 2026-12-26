import { useCallback, useEffect, useState } from 'react';
import { Delete, History, Trash2 } from 'lucide-react';
import { evaluateMathExpression, formatCalcNumber } from './mathParser';

interface HistoryItem {
  id: string;
  expression: string;
  result: string;
}

const HISTORY_STORAGE_KEY = 'nexus-os:calc-history:v1';

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as HistoryItem[]).slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function CalculatorApp() {
  const [expression, setExpression] = useState<string>('0');
  const [lastExpr, setLastExpr] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [scientific, setScientific] = useState<boolean>(false);
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Non-fatal
    }
  }, [history]);

  const appendToken = useCallback(
    (token: string) => {
      setError(null);
      const isOperator = ['+', '-', '*', '/', '%'].includes(token);

      setExpression((prev) => {
        if (justEvaluated) {
          setJustEvaluated(false);
          if (isOperator) {
            return `${prev}${token}`;
          }
          return token === '.' ? '0.' : token;
        }
        if (prev === '0' && token !== '.' && !isOperator && token !== ')') {
          return token;
        }
        return `${prev}${token}`;
      });
    },
    [justEvaluated]
  );

  const handleClear = useCallback(() => {
    setExpression('0');
    setLastExpr('');
    setError(null);
    setJustEvaluated(false);
  }, []);

  const handleBackspace = useCallback(() => {
    setError(null);
    setJustEvaluated(false);
    setExpression((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  }, []);

  const handleEvaluate = useCallback(() => {
    try {
      const value = evaluateMathExpression(expression);
      const formatted = formatCalcNumber(value);
      setLastExpr(expression);
      setExpression(formatted);
      setError(null);
      setJustEvaluated(true);
      setHistory((prev) => [
        { id: crypto.randomUUID(), expression, result: formatted },
        ...prev.slice(0, 29),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xato');
    }
  }, [expression]);

  const handleUnaryAction = (fn: 'sqrt' | 'sq' | 'inv' | 'neg'): void => {
    try {
      const current = evaluateMathExpression(expression);
      let next = current;
      if (fn === 'sqrt') {
        if (current < 0) throw new Error('Manfiy ildiz mavjud emas');
        next = Math.sqrt(current);
      } else if (fn === 'sq') {
        next = current * current;
      } else if (fn === 'inv') {
        if (current === 0) throw new Error('Nolga bo‘lish mumkin emas');
        next = 1 / current;
      } else {
        next = -current;
      }
      const formatted = formatCalcNumber(next);
      setExpression(formatted);
      setError(null);
      setJustEvaluated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xato');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9.()+\-*/%]$/.test(e.key)) {
      e.preventDefault();
      appendToken(e.key);
    } else if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      handleEvaluate();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handleBackspace();
    } else if (e.key === 'Escape' || e.key === 'Delete') {
      e.preventDefault();
      handleClear();
    }
  };

  const buttons: Array<{
    label: string;
    value: string;
    variant?: 'op' | 'fn' | 'eq' | 'num';
    span2?: boolean;
    onClick: () => void;
  }> = [
    { label: 'C', value: 'clear', variant: 'fn', onClick: handleClear },
    { label: '⌫', value: 'back', variant: 'fn', onClick: handleBackspace },
    { label: '%', value: '%', variant: 'fn', onClick: () => appendToken('%') },
    { label: '÷', value: '/', variant: 'op', onClick: () => appendToken('/') },

    { label: '7', value: '7', onClick: () => appendToken('7') },
    { label: '8', value: '8', onClick: () => appendToken('8') },
    { label: '9', value: '9', onClick: () => appendToken('9') },
    { label: '×', value: '*', variant: 'op', onClick: () => appendToken('*') },

    { label: '4', value: '4', onClick: () => appendToken('4') },
    { label: '5', value: '5', onClick: () => appendToken('5') },
    { label: '6', value: '6', onClick: () => appendToken('6') },
    { label: '−', value: '-', variant: 'op', onClick: () => appendToken('-') },

    { label: '1', value: '1', onClick: () => appendToken('1') },
    { label: '2', value: '2', onClick: () => appendToken('2') },
    { label: '3', value: '3', onClick: () => appendToken('3') },
    { label: '+', value: '+', variant: 'op', onClick: () => appendToken('+') },

    { label: '±', value: 'neg', variant: 'fn', onClick: () => handleUnaryAction('neg') },
    { label: '0', value: '0', onClick: () => appendToken('0') },
    { label: '.', value: '.', onClick: () => appendToken('.') },
    { label: '=', value: '=', variant: 'eq', onClick: handleEvaluate },
  ];

  return (
    <div
      tabIndex={0}
      data-testid="calculator-app"
      onKeyDown={handleKeyDown}
      className="flex h-full w-full flex-col overflow-hidden outline-none"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between border-b px-3 py-1.5"
        style={{ borderColor: 'var(--nx-border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => setScientific((v) => !v)}
          className="rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer"
          style={{
            backgroundColor: scientific ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
            color: scientific ? 'var(--nx-accent)' : 'var(--nx-text-secondary)',
          }}
        >
          {scientific ? 'Oddiy' : 'Ilmiy'}
        </button>

        <button
          type="button"
          data-testid="calc-history-toggle"
          aria-label="Hisoblash tarixi"
          onClick={() => setShowHistory((v) => !v)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer"
          style={{
            backgroundColor: showHistory ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
            color: showHistory ? 'var(--nx-accent)' : 'var(--nx-text-secondary)',
          }}
        >
          <History size={13} />
          <span>Tarix ({history.length})</span>
        </button>
      </div>

      {showHistory ? (
        <div data-testid="calc-history-panel" className="flex flex-1 flex-col overflow-hidden p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold">Hisoblash tarixi</span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="inline-flex items-center gap-1 text-[11px] cursor-pointer"
                style={{ color: 'var(--nx-danger)' }}
              >
                <Trash2 size={12} />
                Tozalash
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-xs" style={{ color: 'var(--nx-text-muted)' }}>
              Tarix hozircha bo‘sh
            </div>
          ) : (
            <div className="flex-1 space-y-1.5 overflow-y-auto">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`calc-history-item-${item.id}`}
                  onClick={() => {
                    setExpression(item.result);
                    setShowHistory(false);
                    setJustEvaluated(true);
                    setError(null);
                  }}
                  className="flex w-full flex-col items-end rounded-xl border p-2.5 text-right cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                  style={{
                    borderColor: 'var(--nx-border-subtle)',
                    backgroundColor: 'var(--nx-bg-subtle)',
                  }}
                >
                  <span className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                    {item.expression}
                  </span>
                  <span className="nx-tabular text-sm font-semibold">= {item.result}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between p-3 gap-3">
          {/* Display */}
          <div
            className="flex flex-col items-end justify-end rounded-2xl border px-3.5 py-3 min-h-[84px]"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-subtle)',
            }}
          >
            <div className="min-h-[16px] text-[11px] truncate max-w-full" style={{ color: 'var(--nx-text-muted)' }}>
              {error ? (
                <span style={{ color: 'var(--nx-danger)' }}>{error}</span>
              ) : (
                lastExpr || '\u00A0'
              )}
            </div>
            <div
              data-testid="calc-display"
              className="nx-tabular w-full truncate text-right text-2xl font-semibold tracking-tight"
            >
              {expression}
            </div>
          </div>

          {/* Scientific Row */}
          {scientific && (
            <div className="grid grid-cols-5 gap-1.5">
              {[
                { label: '(', fn: () => appendToken('(') },
                { label: ')', fn: () => appendToken(')') },
                { label: '√x', fn: () => handleUnaryAction('sqrt') },
                { label: 'x²', fn: () => handleUnaryAction('sq') },
                { label: '1/x', fn: () => handleUnaryAction('inv') },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={b.fn}
                  className="h-8 rounded-lg border text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: 'var(--nx-border-subtle)',
                    backgroundColor: 'var(--nx-bg-subtle)',
                    color: 'var(--nx-text-primary)',
                  }}
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}

          {/* Main Keypad */}
          <div className="grid flex-1 grid-cols-4 gap-2">
            {buttons.map((btn) => {
              const isEq = btn.variant === 'eq';
              const isOp = btn.variant === 'op';
              const isFn = btn.variant === 'fn';

              return (
                <button
                  key={btn.label}
                  type="button"
                  data-testid={`calc-btn-${btn.value}`}
                  aria-label={btn.value === 'back' ? 'O‘chirish' : btn.label}
                  onClick={btn.onClick}
                  className="flex items-center justify-center rounded-xl border text-sm font-semibold cursor-pointer transition-transform active:scale-95"
                  style={{
                    borderColor: isEq || isOp ? 'transparent' : 'var(--nx-border-subtle)',
                    backgroundColor: isEq
                      ? 'var(--nx-accent)'
                      : isOp
                        ? 'var(--nx-accent-soft)'
                        : isFn
                          ? 'var(--nx-bg-subtle-hover)'
                          : 'var(--nx-bg-subtle)',
                    color: isEq
                      ? 'var(--nx-accent-contrast)'
                      : isOp
                        ? 'var(--nx-accent)'
                        : 'var(--nx-text-primary)',
                  }}
                >
                  {btn.value === 'back' ? <Delete size={16} /> : btn.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
