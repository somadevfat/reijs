import { compile } from "./compiler.ts";

/**
 * プロジェクトのビルドを実行するメイン関数
 * App.tsxを読み込み、コンパイルして index.html を出力します。
 */
async function build() {
    // 入力ソースファイルの読み込み
    const source = await Deno.readTextFile("./App.tsx");
    
    // ASTコンパイラによる変換を実行
    const html = compile(source);
    
    // 生成されたHTMLをファイルとして書き出し
    await Deno.writeTextFile("./index.html", html);
    
    console.log("Build complete: index.html has been generated.");
}

// ビルドプロセスの開始
build();
