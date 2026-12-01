/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness with isolated TS module loading. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");

const file = "lib/inappropriate-words.ts";
const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const mod = { exports: {} };
vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename: file })(require, mod, mod.exports);
const { findInappropriateFields } = mod.exports;
const hit = (text) => findInappropriateFields([{ label: "X", text }]).length === 1;

test("matches banned words as whole words, any case", () => {
  for (const text of ["địt", "Đụ má", "ĐÉO cho", "đồ lồn.", "cặc!", "buồi", "con đĩ", "VCL", "vkl", "(đmm)", "đcm", "clgt?"]) {
    assert.ok(hit(text), text);
  }
});

test("catches decomposed (NFD) input", () => {
  assert.ok(hit("đồ lồn".normalize("NFD")));
  assert.ok(hit("ĐÉO".normalize("NFD")));
  assert.ok(!hit("lồng chim".normalize("NFD")));
});

test("does not match innocent words containing them", () => {
  for (const text of ["lồng chim", "chợ Đụn", "đình Điếm", "cặp sách", "điện nước", "vclx", "abc_vcl", "đĩa", "", null, undefined]) {
    assert.ok(!hit(text), String(text));
  }
});

test("returns offending labels once, in input order", () => {
  assert.deepEqual(
    findInappropriateFields([
      { label: "Tiêu đề", text: "Căn hộ đẹp" },
      { label: "Mô tả", text: "vcl luôn" },
      { label: "Tiện ích khác", text: "lồng chim" },
      { label: "Khoản phí khác", text: "phí đéo gì" },
      { label: "Mô tả", text: "clgt" },
    ]),
    ["Mô tả", "Khoản phí khác"],
  );
});
