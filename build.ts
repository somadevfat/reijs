import { compile } from "./compiler.ts";

async function build() {
    const source = await Deno.readTextFile("./App.tsx");
    const html = compile(source);
    await Deno.writeTextFile("./index.html", html);
    console.log("Build complete: index.html has been generated.");
}

build();
