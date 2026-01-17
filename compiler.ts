import { Project, SyntaxKind, SourceFile, Node, JsxOpeningElement, JsxSelfClosingElement } from "ts-morph";
import { registry } from "./reijs.ts";

/**
 * AST（抽象構文木）をベースとしたReiJSコンパイラクラス
 * TSXソースコードを解析し、JSを一切含まないHTMLとCSSを生成します。
 */
export class ReiCompiler {
  private cssRules: string[] = [];
  private htmlInputs: string[] = [];
  private project: Project;

  /**
   * コンパイラの初期化。ts-morphのプロジェクトをセットアップします。
   */
  constructor() {
    this.project = new Project({
      compilerOptions: {
        jsx: 1, // JsxEmit.Preserve: JSXをそのまま保持して解析
      }
    });
  }

  /**
   * コンパイルのメインエントリーポイント
   * @param source - 入力となるTSXソースコードの文字列
   * @returns 生成された完全なHTML（CSS内蔵）の文字列
   */
  public compile(source: string): string {
    this.reset();
    
    // 1. ASTの生成
    const sourceFile = this.project.createSourceFile("temp.tsx", source, { overwrite: true });

    // 2. 状態（useCssState）の解析と抽出
    this.extractStates(sourceFile);

    // 3. JSX構造の解析とHTML変換
    const bodyContent = this.generateBody(sourceFile);

    // 4. アセット構築
    return this.generateFullHtml(bodyContent);
  }

  /**
   * 内部状態をリセットします。
   */
  private reset() {
    this.cssRules = [];
    this.htmlInputs = [];
    registry.clear();
  }

  /**
   * ASTを使用して useCssState の呼び出しを抽出し、レジストリに登録します。
   * @param sourceFile - 解析対象のソースファイル
   */
  private extractStates(sourceFile: SourceFile) {
    sourceFile.getDescendantsOfKind(SyntaxKind.VariableDeclaration).forEach(decl => {
      const init = decl.getInitializerIfKind(SyntaxKind.CallExpression);
      
      if (init && init.getExpression().getText().includes("useCssState")) {
        const arg = init.getArguments()[0];
        const initialValue = arg?.getKind() === SyntaxKind.TrueKeyword;
        const id = registry.register(initialValue);
        
        const binding = decl.getNameNode();
        if (Node.isArrayBindingPattern(binding)) {
          const elements = binding.getElements();
          const stateName = elements[0].getText();

          this.htmlInputs.push(
            `<input type="checkbox" id="${id}" class="rei-state-input" ${initialValue ? "checked" : ""}>`
          );
          
          this.cssRules.push(`
            #${id}:checked ~ .container .status-${stateName}::after { content: "ON"; color: green; font-weight: bold; }
            #${id}:not(:checked) ~ .container .status-${stateName}::after { content: "OFF"; color: red; font-weight: bold; }
          `);
        }
      }
    });
  }

  /**
   * Appコンポーネントを特定し、JSXノードを再帰的にレンダリングします。
   * @param sourceFile - 解析対象のソースファイル
   * @returns HTML文字列
   */
  private generateBody(sourceFile: SourceFile): string {
    // App関数の戻り値（JSX）を直接探す
    const jsxRoots = sourceFile.getDescendantsOfKind(SyntaxKind.JsxElement);
    if (jsxRoots.length === 0) {
        const selfClosing = sourceFile.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement);
        if (selfClosing.length > 0) return this.renderNode(selfClosing[0]);
        return "<!-- JSX not found -->";
    }

    // 最初に見つかった親のJSX要素（通常はAppの最外枠）をルートとする
    const root = jsxRoots.find(node => !node.getFirstAncestorByKind(SyntaxKind.JsxElement)) || jsxRoots[0];
    return this.renderNode(root);
  }

  /**
   * ASTノードを再帰的に巡回し、HTML文字列へと変換します（再帰レンダラー）
   * @param node - 走査対象のASTノード
   * @returns 対応するHTML断片
   */
  private renderNode(node: Node): string {
    // 1. JSX要素 (<tag>...</tag>)
    if (Node.isJsxElement(node)) {
      const opening = node.getOpeningElement();
      const tagName = opening.getTagNameNode().getText();
      const attrs = this.renderAttributes(opening);
      const children = node.getJsxChildren().map(child => this.renderNode(child)).join("");
      
      // button は label に変換する（ReiJSコアロジック）
      const finalTag = (tagName === "button" && attrs.includes("for=")) ? "label" : tagName;
      return `<${finalTag} ${attrs}>${children}</${finalTag}>`;
    }

    // 2. 自前閉じJSX要素 (<tag />)
    if (Node.isJsxSelfClosingElement(node)) {
      const tagName = node.getTagNameNode().getText();
      const attrs = this.renderAttributes(node);
      return `<${tagName} ${attrs} />`;
    }

    // 3. テキストノード
    if (Node.isJsxText(node)) {
      return node.getText().trim();
    }

    // 4. JSX式 ({ ... })
    if (Node.isJsxExpression(node)) {
      const expression = node.getExpression();
      if (!expression) return "";

      // 条件付きレンダリング: {state && <Content />}
      if (Node.isBinaryExpression(expression) && expression.getOperatorToken().getKind() === SyntaxKind.AmpersandAmpersandToken) {
        const _left = expression.getLeft().getText();
        const right = expression.getRight();
        
        // 状態レジストリからIDを特定
        const matchedState = registry.getStates().find(() => true); // 簡易化: 本来は変数名で紐付け
        if (matchedState) {
          const className = `rei-target-${matchedState.id}`;
          this.cssRules.push(`#${matchedState.id}:not(:checked) ~ .container .${className} { display: none; }`);
          this.cssRules.push(`#${matchedState.id}:checked ~ .container .${className} { display: block; }`);
          
          return `<div class="${className}">${this.renderNode(right)}</div>`;
        }
      }

      // 三項演算子: {state ? "A" : "B"}
      if (Node.isConditionalExpression(expression)) {
        return `${expression.getWhenTrue().getText().replace(/"/g, "")} / ${expression.getWhenFalse().getText().replace(/"/g, "")}`;
      }

      return expression.getText();
    }

    // 5. カッコ付きの式 ( ( ... ) )
    if (Node.isParenthesizedExpression(node)) {
      return this.renderNode(node.getExpression());
    }

    // 6. フラグメントやその他
    if (Node.isJsxFragment(node)) {
      return node.getJsxChildren().map(child => this.renderNode(child)).join("");
    }

    return "";
  }

  /**
   * JSX属性をHTML属性へと変換します。onClickをforに変えるなどの「乗っ取り」もここで行います。
   * @param element - JSX開始タグまたは自前閉じ要素
   * @returns スペース区切りの属性文字列
   */
  private renderAttributes(element: JsxOpeningElement | JsxSelfClosingElement): string {
    const attrs: string[] = [];
    
    element.getAttributes().forEach(attr => {
      if (Node.isJsxAttribute(attr)) {
        const name = attr.getNameNode().getText();
        const init = attr.getInitializer();
        let value = "";

        if (Node.isStringLiteral(init)) {
          value = init.getLiteralValue();
        } else if (Node.isJsxExpression(init)) {
          const expr = init.getExpression();
          // onClick={() => setState(!state)} の変換
          if (name === "onClick") {
            // 現在は簡易的に全stateのトグルとして扱う（将来的にIDを紐付け）
            const state = registry.getStates()[attrs.length % registry.getStates().length]; 
            attrs.push(`class="rei-trigger" for="${state.id}"`);
            return;
          }
          value = expr?.getText() || "";
        }

        // 属性名の変換
        const finalName = name === "className" ? "class" : name;
        if (finalName !== "onClick") {
          attrs.push(`${finalName}="${value}"`);
        }
      }
    });

    return attrs.join(" ");
  }

  /**
   * HTMLとCSSを統合して最終的なドキュメントを生成します。
   */
  private generateFullHtml(body: string): string {
    return `
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>ReiJS | Pure AST Architecture</title>
  <style>
    :root { --primary: #000; --bg: #f8f9fa; }
    body { font-family: system-ui, -apple-system, sans-serif; padding: 2rem; background: var(--bg); color: #000; }
    .container { max-width: 600px; margin: 0 auto; background: #fff; padding: 2rem; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #eee; }
    .rei-state-input { display: none; }
    .rei-trigger { display: inline-block; padding: 0.6rem 1.2rem; background: var(--primary); color: #fff !important; border-radius: 6px; cursor: pointer; user-select: none; transition: opacity 0.2s; font-weight: 500; margin: 0.25rem; }
    .rei-trigger:hover { opacity: 0.8; }
    .card { margin-top: 1rem; padding: 1.5rem; background: #fff; border-radius: 8px; border: 1px solid #ddd; }
    .status-badge { display: inline-block; padding: 0.2rem 0.6rem; border-radius: 20px; font-size: 0.8rem; background: #eee; }
    ${this.cssRules.join("\n")}
  </style>
</head>
<body>
  ${this.htmlInputs.join("\n")}
  ${body}
</body>
</html>`.trim();
  }
}

/**
 * 外部向けコンパイル関数
 */
export function compile(source: string): string {
  const compiler = new ReiCompiler();
  return compiler.compile(source);
}
