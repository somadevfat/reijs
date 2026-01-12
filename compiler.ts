export function compile(source: string): string {
  let html = source;
  const cssLines: string[] = [];

  // インポート文を削除
  html = html.replace(/import\s+.*?\s+from\s+['"].*?['"];?\n*/g, "");
  // プラグマを削除
  html = html.replace(/\/\*\*.*?\*\/\n*/g, "");

  // 1. useCssState の抽出
  const stateRegex = /const\s+\[(\w+),\s+(\w+)\]\s+=\s+useCssState\((\w+)\);/g;
  let match;
  const states: { name: string; setter: string; initial: string; id: string }[] = [];

  while ((match = stateRegex.exec(source)) !== null) {
    const [_, name, setter, initial] = match;
    const id = `rei-state-${Math.random().toString(36).substr(2, 9)}`;
    states.push({ name, setter, initial, id });
  }

  html = html.replace(stateRegex, "");

  // 2. 状態管理用のチェックボックスを挿入
  let stateInputs = states
    .map((s) => `<input type="checkbox" id="${s.id}" class="rei-state-input" ${s.initial === "true" ? "checked" : ""}>`)
    .join("\n");

  // 3. onClick={...} を label に変換
  states.forEach((s) => {
    const setterRegex = new RegExp(`onClick=\\{\\(\\) => ${s.setter}\\(.*?\\)\\}`, "g");
    html = html.replace(setterRegex, `class="rei-trigger" for="${s.id}"`);
  });

  // タグ名の置換 (button を label に)
  html = html.replace(/<button([^>]*?)class="rei-trigger"/g, `<label$1class="rei-trigger"`);
  html = html.replace(/class="rei-trigger"([^>]*?)<\/button>/g, `class="rei-trigger"$1</label>`);

  // 三項演算子の簡易処理 (デモ用: コンパイル時に消去するか、CSSで切り替える必要があるが、一旦簡略化してラベル名を固定)
  html = html.replace(/\{(\w+)\s*\?\s*"([^"]+)"\s*:\s*"([^"]+)"\}/g, "$2 / $3");

  // 4. 条件付きレンダリングの変換
  states.forEach((s) => {
    const condRegex = new RegExp(`\\{${s.name} && \\(([^]*?)\\)\\}`, "g");
    html = html.replace(condRegex, (match, content) => {
      const classMatch = content.match(/className="([^"]+)"/);
      // クラス名が複数ある場合は最初のものを使用するか、ドットで繋ぐ
      const className = classMatch ? classMatch[1].split(' ')[0] : `rei-target-${s.name}`;
      
      let processedContent = content;
      if (!classMatch) {
         processedContent = content.replace(/<(\w+)/, `<$1 class="${className}"`);
      }

      cssLines.push(`#${s.id}:not(:checked) ~ .container .${className} { display: none; }`);
      cssLines.push(`#${s.id}:checked ~ .container .${className} { display: block; }`);
      
      return processedContent;
    });
  });

  // JSXのクリーンアップ
  html = html.replace(/className=/g, "class=");
  html = html.replace(/const App = \(\) => \{/g, "");
  html = html.replace(/return \(/g, "");
  html = html.replace(/\);/g, "");
  html = html.replace(/\};/g, "");
  html = html.replace(/^\s*\}\s*$/gm, "");

  const finalHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>ReiJS Complex Demo</title>
  <style>
    body { 
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; 
      padding: 2rem; 
      background: #f8f9fa; 
      color: #000;
    }
    h1, h2, h3, p, label { color: #000; }
    .container { 
      max-width: 600px;
      margin: 0 auto;
      background: white; 
      padding: 2rem; 
      border-radius: 12px; 
      box-shadow: 0 10px 25px rgba(0,0,0,0.05); 
      border: 1px solid #eee;
    }
    .rei-state-input { display: none; }
    .rei-trigger { 
      display: inline-block;
      padding: 0.6rem 1.2rem;
      background: #000;
      color: white !important;
      border-radius: 6px;
      cursor: pointer;
      user-select: none;
      margin-bottom: 0.5rem;
      margin-right: 0.5rem;
      font-weight: 500;
      transition: opacity 0.2s;
    }
    .rei-trigger:hover { opacity: 0.8; }
    .card { 
      margin-top: 1rem; 
      padding: 1.5rem; 
      background: #fff; 
      border-radius: 8px; 
      border: 1px solid #ddd;
    }
    .status-badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 20px;
      font-size: 0.8rem;
      background: #eee;
    }
    .toolbar { margin-bottom: 1.5rem; }
    ${cssLines.join("\n    ")}
    
    ${states.map(s => `
      #${s.id}:checked ~ .container .status-${s.name}::after { content: "ON"; color: green; font-weight: bold; }
      #${s.id}:not(:checked) ~ .container .status-${s.name}::after { content: "OFF"; color: red; font-weight: bold; }
    `).join("")}
  </style>
</head>
<body>
  ${stateInputs}
  ${html}
</body>
</html>
  `.trim();

  return finalHtml;
}
