const fs = require("node:fs"),
  crypto = require("node:crypto");
const shell = ["./"],
  digest = crypto.createHash("sha256");
for (const dir of ["art", "cartlink", "js", "."]) {
  for (const file of dir === "."
    ? [
        "index.html",
        "cartlink-export.html",
        "styles.css",
        "cartlink.json",
        "cartlink-tools.json",
        "manifest.webmanifest",
        "metadata.json",
        "Coverage.md",
      ]
    : fs.readdirSync(dir)) {
    const path = dir + "/" + file;
    fs.mkdirSync("dist/" + dir, { recursive: true });
    fs.copyFileSync(path, "dist/" + path);
    shell.push(path);
    digest.update(fs.readFileSync(path));
  }
}
const worker = fs.readFileSync("sw.js", "utf8");
fs.writeFileSync(
  "dist/sw.js",
  worker.replace(
    /var CACHE[^]*?\];/,
    'var CACHE="trackrecords-' +
      digest.digest("hex").slice(0, 14) +
      '";var SHELL=' +
      JSON.stringify(shell) +
      ";",
  ),
);
console.log(shell.length, "shell paths");
