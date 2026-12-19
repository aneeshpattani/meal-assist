import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith(".") && !path.extname(specifier)) {
    const parent = context.parentURL ? fileURLToPath(context.parentURL) : process.cwd();
    const base = path.resolve(path.dirname(parent), specifier);
    for (const ext of [".ts", ".tsx", ".js", ".mjs"]) {
      if (fs.existsSync(base + ext)) {
        return {
          url: pathToFileURL(base + ext).href,
          shortCircuit: true,
        };
      }
    }
  }
  return nextResolve(specifier, context);
}
