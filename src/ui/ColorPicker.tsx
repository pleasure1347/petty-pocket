import { useState } from 'react';
import { useCategoryColor } from '../app/prefs';
import { COLORS, parseHex } from '../domain/colors';
import { useT, type Messages } from '../i18n';
import { Field } from './controls';

/** The browser's own colour picker, with a field for typing the code. A code that isn't finished changes nothing. */
export function ColorPicker({ value, on = false, onChange }: { value: string; /** This is the colour in use. */ on?: boolean; onChange: (hex: `#${string}`) => void }) {
  const t = useT();
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  const [wrong, setWrong] = useState(false);
  // A colour picked somewhere else replaces the text, but what's being typed is left alone.
  if (value !== shown) {
    setShown(value);
    if (parseHex(text) !== value) {
      setText(value);
      setWrong(false);
    }
  }
  const check = () => {
    const hex = parseHex(text);
    setWrong(!hex);
    if (hex) setText(hex);
  };
  return (
    <div className="flex items-start gap-3">
      <span className="shrink-0">
        <span aria-hidden className="mb-1.5 block text-xs">&nbsp;</span>
        <input
          type="color"
          aria-label={t.colors.pick}
          value={value}
          onChange={(e) => onChange(e.target.value as `#${string}`)}
          className={`block h-12 w-16 cursor-pointer rounded-xl border border-line-strong bg-transparent p-1.5 ${on ? 'shadow-[inset_0_0_0_2px_var(--chart)]' : ''}`}
        />
      </span>
      <div className="min-w-0 flex-1">
        <Field label={t.colors.code} error={wrong ? t.colors.codeWrong(value) : null}>
          {(p) => (
            <input
              {...p}
              value={text}
              // A form around it can't be saved while the code is wrong.
              required
              pattern="\s*#?([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\s*"
              onInvalid={() => setWrong(true)}
              maxLength={12}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              onChange={(e) => {
                setText(e.target.value);
                setWrong(false);
                const hex = parseHex(e.target.value);
                if (hex) onChange(hex);
              }}
              onBlur={check}
              onKeyDown={(e) => e.key === 'Enter' && check()}
            />
          )}
        </Field>
      </div>
    </div>
  );
}

/** What a category's colour is called: its name, or the code of the user's own colour. */
export const colorName = (t: Messages, stored: string): string => t.lists.colors[stored] ?? (stored.startsWith('#') ? parseHex(stored) : null) ?? t.lists.colors.grey!;

/** The fifteen category colours, or one of the user's own. */
export function CategoryColorField({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const t = useT();
  const colorOf = useCategoryColor();
  const own = value.startsWith('#');
  // A tap on a ready-made colour starts the code field afresh, so an unfinished code can't block saving.
  const [taps, setTaps] = useState(0);
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-ink-2">{t.lists.color}{t.colors.colon}{colorName(t, value)}</legend>
      <div className="mb-3 grid grid-cols-[repeat(auto-fill,2.75rem)] justify-between gap-1.5">
        {COLORS.map((c) => (
          <button key={c} type="button" aria-label={t.lists.colors[c]} aria-pressed={c === value} onClick={() => { setTaps(taps + 1); onChange(c); }} className={`grid size-11 place-items-center rounded-xl ${c === value ? 'bg-main-soft shadow-[inset_0_0_0_2px_var(--chart)]' : 'bg-subtle'}`}>
            <span className="size-6 rounded-full" style={{ background: colorOf(c).fill }} />
          </button>
        ))}
      </div>
      <ColorPicker key={taps} value={own ? value : colorOf(value).fill} on={own} onChange={onChange} />
    </fieldset>
  );
}
