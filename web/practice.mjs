import { build } from "esbuild";
import { readFileSync as read, writeFileSync as write } from "node:fs";
const result = await build({
  entryPoints: ["practice.tsx"],
  bundle: true,
  write: false,
  jsx: "automatic",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
});
const font = read(
  "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
).toString("base64");
write(
  "../EthiYo-Practice.html",
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EthiYo • Practice ride</title><style>@font-face{font-family:"Manrope Variable";src:url(data:font/woff2;base64,${font});font-weight:200 800}${read("app/style.css", "utf8")}</style></head><body><div id="app"></div><script>${result.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`,
);
