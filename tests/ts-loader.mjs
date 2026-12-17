import { registerHooks } from "node:module";

// Node 24 can execute these TypeScript modules without building the Next.js application.
registerHooks({
  resolve(name, context, next) {
    if (name === "server-only") return { url: "data:text/javascript,export {};", shortCircuit: true };
    if (name === "next/server") return { url: "data:text/javascript,export const NextResponse=Response;", shortCircuit: true };
    if (name.startsWith("@/lib/")) name = new URL("../" + name.slice(2) + ".ts", import.meta.url).href;
    const local = context.parentURL?.split("?")[0].endsWith(".ts") && name.startsWith("./");
    const resolved = next(local ? name + ".ts" : name, context);
    if (resolved.url.split("?")[0].endsWith(".ts")) return { ...resolved, format: "module-typescript" };
    return resolved;
  },
});
