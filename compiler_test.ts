import { assertEquals, assert } from "https://deno.land/std@0.210.0/assert/mod.ts";
import { assertSnapshot } from "https://deno.land/std@0.210.0/testing/snapshot.ts";
import { compile } from "./compiler.ts";

/**
 * ReiJSコンパイラの自動テスト
 * 致命的な不整合（IDとラベルの不一致）のチェックと、出力を固定するスナップショットテストを行います。
 */
Deno.test("ReiCompiler - 整合性とスナップショットの検証", async (t) => {
  const source = `
    import { useCssState } from "./reijs.ts";
    export function App() {
      const [show, setShow] = useCssState(false);
      return (
        <div>
          <button onClick={() => setShow(!show)}>Toggle</button>
          {show && <div>Content</div>}
        </div>
      );
    }
  `;

  const html = compile(source);

  // --- 1. 致命的な不整合の自動チェック (Invariant check) ---
  
  /** HTML内の label の for 属性をすべて抽出 */
  const forMatches = [...html.matchAll(/for="([^"]+)"/g)].map(m => m[1]);
  /** HTML内の input の id 属性をすべて抽出 */
  const idMatches = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);

  for (const forId of forMatches) {
    assert(
      idMatches.includes(forId),
      `致命的なエラー: ラベルの指し先(for="${forId}")に対応する入力要素(id="${forId}")が見つかりません。`
    );
  }

  // --- 2. スナップショットテスト (Regression check) ---
  // これにより、将来的にHTMLの微細な構造変更があった場合に検知できます。
  await assertSnapshot(t, html);
});
