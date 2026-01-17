import { Project, SyntaxKind } from "ts-morph";

const project = new Project();
const sourceFile = project.addSourceFileAtPath("./App.tsx");

console.log("=== App.tsx の構造解析 (AST) ===\n");

// 1. 状態の定義を探す
console.log("1. 状態フック (useCssState) の特定:");
sourceFile.getVariableDeclarations().forEach(decl => {
  const init = decl.getInitializerIfKind(SyntaxKind.CallExpression);
  if (init && init.getExpression().getText() === "useCssState") {
    const name = decl.getName(); // "[showProfile, setShowProfile]"
    const args = init.getArguments()[0]?.getText();
    console.log(`   [State Found] 変数: ${name}, 初期値: ${args}`);
  }
});

// 2. JSX内のタグ構造を追跡
console.log("\n2. JSXタグのネスト構造 (一部):");
sourceFile.getDescendantsOfKind(SyntaxKind.JsxElement).slice(0, 5).forEach(el => {
  const tagName = el.getOpeningElement().getTagNameNode().getText();
  console.log(`   <${tagName}>`);
  el.getJsxChildren().forEach(child => {
      if (child.getKind() === SyntaxKind.JsxElement) {
          const childTag = child.asKind(SyntaxKind.JsxElement)?.getOpeningElement().getTagNameNode().getText();
          if (childTag) console.log(`      ├── <${childTag}>`);
      } else if (child.getKind() === SyntaxKind.JsxSelfClosingElement) {
          const childTag = child.asKind(SyntaxKind.JsxSelfClosingElement)?.getTagNameNode().getText();
          if (childTag) console.log(`      ├── <${childTag} />`);
      }
  });
});
