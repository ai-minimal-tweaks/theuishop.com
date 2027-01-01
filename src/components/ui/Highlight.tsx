/** Colours a short piece of code. Long files go to the full editor instead, which only draws what is on screen. */
const JS = String.raw`(?<c>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<s>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|` + "`(?:\\\\.|[^`\\\\])*`" + String.raw`)|(?<k>\b(?:import|export|from|default|function|return|const|let|var|if|else|for|while|of|in|new|type|interface|extends|as|async|await|class|typeof|null|undefined|true|false|this|break|continue|switch|case|throw|try|catch|finally)\b)|(?<n>\b\d[\d_.]*(?:e-?\d+)?\b)|(?<t><\/?[A-Za-z][\w.]*|[A-Za-z_$][\w$]*(?=\())`;
const RULES: Record<string, string> = {
  js: JS,
  json: String.raw`(?<t>"(?:\\.|[^"\\])*"(?=\s*:))|(?<s>"(?:\\.|[^"\\])*")|(?<k>\b(?:true|false|null)\b)|(?<n>-?\b\d[\d.]*(?:e-?\d+)?\b)`,
  css: String.raw`(?<c>\/\*[\s\S]*?\*\/)|(?<s>"[^"\n]*"|'[^'\n]*')|(?<k>@[\w-]+)|(?<t>[\w-]+(?=\s*:[^:]))|(?<n>#[\da-fA-F]{3,8}\b|-?\b\d*\.?\d+[a-z%]*)`,
  html: String.raw`(?<c><!--[\s\S]*?-->)|(?<s>"[^"\n]*"|'[^'\n]*')|(?<t><\/?[\w!-]+|\/?>)|(?<k>[\w-]+(?==))`,
  bash: String.raw`(?<c>#[^\n]*)|(?<s>"[^"\n]*"|'[^'\n]*')|(?<t>^\s*[\w./-]+)|(?<k>\s--?[\w-]+)`,
};
const COLOR: Record<string, string> = { c: "#8d909c", s: "#d7ff81", k: "#8fbcff", n: "#ffb48f", t: "#f3c6ff" };

type Piece = { text: string; color?: string };

function lines(code: string, lang: string): Piece[][] {
  const rule = RULES[/^(tsx|ts|jsx|js)$/.test(lang) ? "js" : lang];
  const out: Piece[][] = [[]];
  const put = (text: string, color?: string) =>
    text.split("\n").forEach((part, i) => {
      if (i) out.push([]);
      if (part) out[out.length - 1].push({ text: part, color });
    });
  let at = 0;
  if (rule)
    for (const m of code.matchAll(new RegExp(rule, "gm"))) {
      put(code.slice(at, m.index));
      put(m[0], COLOR[Object.keys(m.groups!).find((g) => m.groups![g] !== undefined)!]);
      at = m.index + m[0].length;
    }
  put(code.slice(at));
  return out;
}

export function Highlight({ code, lang, label }: { code: string; lang: string; label: string }) {
  const all = lines(code.replace(/\n$/, ""), lang);
  return (
    <pre tabIndex={0} role="region" aria-label={label} className="code-lines" style={{ ["--gutter" as string]: `${String(all.length).length}ch` }}>
      <code>
        {all.map((line, i) => (
          <span key={i} className="code-line">
            {line.map((p, k) => (p.color ? <span key={k} style={{ color: p.color }}>{p.text}</span> : p.text))}
            {"\n"}
          </span>
        ))}
      </code>
    </pre>
  );
}
