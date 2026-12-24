// 🧹 古いビルド成果物（削除済みテスト等）が残らないよう dist を消す
import { rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
// 🔐 消す対象がリポジトリ直下の dist であることを確認する
if (dirname(dist) !== root || basename(dist) !== "dist") {
  console.error("dist のパスが想定と違うため中止します");
  process.exit(1);
}
rmSync(dist, { recursive: true, force: true });
