import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { tracks, projects } from "../src/content/catalog";
import { kits } from "../src/content/project-kits";
import { cppPath5 } from "../src/content/path5-cpp";
import { webPath5 } from "../src/content/path5-web";
import { opsPath5 } from "../src/content/path5-ops";

// Only reviewed first-party lesson and reference fixtures. No user input,
// real service, learner directory, source checkout writes or network.
function fixture(t: import("node:test").TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "academy-k5-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  function run(file: string, args: string[], input = "", status = 0) {
    const r = spawnSync(file, args, {
      cwd: dir,
      timeout: 30000,
      maxBuffer: 65536,
      input,
      encoding: "utf8",
      env: {
        NODE_ENV: "test",
        PATH: process.env.PATH,
        HOME: dir,
        TMPDIR: dir,
        LC_ALL: "C",
      },
    });
    assert.equal(r.status, status, r.error?.message || r.stderr || r.stdout);
    return r.stdout;
  }
  return {
    run,
    write: (name: string, body: string) => writeFileSync(join(dir, name), body),
    cpp: (source: string, input = "") => {
      run(
        "g++",
        [
          "-std=c++17",
          "-Wall",
          "-Wextra",
          "-Werror",
          "-pedantic",
          "-x",
          "c++",
          "-",
          "-o",
          "lesson",
        ],
        source,
      );
      return run(join(dir, "lesson"), [], input);
    },
  };
}
test("Новые мастерские: три связных маршрута от примера до проверки", () => {
  const questions = tracks.flatMap((t) =>
    t.lessons.map((l) => l.exercise.question),
  );
  for (const [id, path] of [
    ["cpp-room", cppPath5],
    ["web-basket", webPath5],
    ["ops-canary", opsPath5],
  ] as const) {
    const kit = kits[id];
    const project = projects.find((p) => p.id === id)!;
    const track = tracks.find((t) => t.id === project.trackId)!;
    assert.equal(project.milestones.length, 4);
    assert.ok(
      project.acceptance.length >= 4 && kit.files["README.md"].includes("##"),
    );
    for (const item of path) {
      assert.ok(kit.prerequisites.includes(item.id), item.id);
      assert.ok(
        track.lessons.some((l) => l.id === item.id),
        item.id,
      );
      assert.equal(
        questions.filter((q) => q === item.exercise.question).length,
        1,
      );
      assert.ok(
        item.prerequisites.length >= 1 && item.exercise.hints.length >= 2,
      );
    }
  }
});
test(
  "Бронирование: C++17, два соседа, оптимум и приоритет заявки",
  { skip: spawnSync("g++", ["--version"]).status === 0 ? false : "нет g++" },
  (t) => {
    const { cpp } = fixture(t);
    const [overlap, index, earliest] = cppPath5.map((l) => l.example!.code);
    assert.equal(cpp(overlap), "FREE\nBUSY\nBUSY\nINVALID\n");
    assert.equal(cpp(index), "1\n0\n0 10\n10 20\n20 30\n");
    assert.equal(cpp(earliest), "2\n3\n4\n");
    assert.equal(cpp(earliest.replaceAll(".end,", ".start,")), "1\n4\n");
    const f = kits["cpp-room"].files;
    const input = f["requests.txt"];
    const starter = f["main.cpp"];
    assert.notEqual(cpp(starter, input), f["expected.txt"]);
    const reference = starter.replace(
      /    \/\/ Проверь диапазон[^\n]+\n[^\n]+/,
      String.raw`    if (slot.start < 540 || slot.start >= slot.end || slot.end > 1080) {
      std::cout << id << " INVALID\n";
      continue;
    }
    auto it = schedule.begin();
    while (it != schedule.end() && it->end <= slot.start) ++it;
    if (it != schedule.end() && it->start < slot.end) {
      std::cout << id << " BUSY\n";
      continue;
    }
    schedule.insert(it,slot);
    std::cout << id << " OK\n";`,
    );
    assert.equal(cpp(reference, input), f["expected.txt"]);
    assert.equal(
      cpp(reference, "\n540 1080\n541 600\n539 540\n540+600\n"),
      "1 INVALID\n2 OK\n3 BUSY\n4 INVALID\n5 INVALID\nSLOT 2 540 1080\n",
    );
  },
);
test("Корзина: ограничение, округление, отмена, отказ заготовке и приёмка модели", (t) => {
  const { run, write } = fixture(t);
  const [cart, discount, undo] = webPath5.map((l) => l.example!.code);
  const js = (code: string) => run(process.execPath, ["-"], code);
  assert.equal(js(cart), "0 1\ntrue\ntrue\n");
  assert.equal(js(discount), "2 3\n27 27 14\n");
  assert.equal(js(undo), "true true\ntrue true\n");
  const f = kits["web-basket"].files;
  write("check.cjs", f["check.cjs"]);
  write("script.js", f["script.js"]);
  run(process.execPath, ["check.cjs"], "", 1);
  const model = f["script.js"]
    .replace(
      "  return state;",
      `  if(action.type==="undo")
    return state.previous ? {quantities:state.previous,previous:null} : state;
  const q=state.quantities, {id,delta}=action;
  if(action.type!=="change" || !Object.hasOwn(q,id) || ![-1,1].includes(delta)) return state;
  const qty=q[id]+delta;
  if(qty<0 || qty>9) return state;
  return {quantities:{...q,[id]:qty},previous:q};`,
    )
    .replace(
      "  return 0;",
      `  const sum=quantities.book*prices.book+quantities.pencil*prices.pencil;
  return sum-(quantities.book+quantities.pencil>=3 ? Math.floor(sum/10) : 0);`,
    );
  write("script.js", model);
  assert.match(run(process.execPath, ["check.cjs"]), /Модель прошла/);
});
test(
  "Оценка выпуска: p95, размеры групп, статусы и шесть прогонов сценария проверки",
  { skip: process.platform === "linux" ? false : "нужен GNU/Linux" },
  (t) => {
    const { run, write } = fixture(t);
    const bash = (code: string) => run("bash", ["--noprofile", "--norc"], code);
    const [tail, floor, policy] = opsPath5.map((l) => l.example!.code);
    assert.equal(bash(tail), "20 19 300\n");
    assert.equal(bash(tail.replace("i<18", "i<17")), "19 19 900\n");
    assert.equal(bash(floor), "199 1\nWAIT\n");
    assert.equal(
      bash(floor.replace("'next 1 0'", "'next 1 0' 'next 19 1'")),
      "199 20\nREADY\nnext 5.0%\n",
    );
    assert.equal(
      bash(policy),
      "INVALID 2\nWAIT 3\nBASELINE 4\nSTOP 1\nPASS 0\n",
    );
    const f = kits["ops-canary"].files;
    write("sample.log", f["sample.log"]);
    write("check.sh", f["check.sh"]);
    write("gate.sh", f["gate.sh"]);
    run("bash", ["check.sh"], "", 1);
    const reference = String.raw`LC_ALL=C awk '
  NF != 3 || $1 !~ /^(base|next)$/ || $2 !~ /^(200|500)$/ || $3 !~ /^[0-9]+$/ || $3+0>60000 || NR>10000 { bad=1; exit }
  { n[$1]++; if ($2==500) errors[$1]++; if ($3+0>300) slow[$1]++ }
  function healthy(id) { return errors[id]*100<=5*n[id] && slow[id]*100<=5*n[id] }
  END {
    if (bad) {print "INVALID";exit 2}
    if (n["base"]<20 || n["next"]<20) {print "WAIT";exit 3}
    if (!healthy("base")) {print "BASELINE";exit 4}
    if (!healthy("next")) {print "STOP";exit 1}
    print "PASS"
  }
'`;
    write("gate.sh", reference);
    assert.match(run("bash", ["check.sh"]), /Шесть сценариев пройдены/);
    assert.equal(
      run("bash", ["gate.sh"], f["sample.log"].repeat(251), 2),
      "INVALID\n",
    );
    assert.equal(
      run(
        "bash",
        ["gate.sh"],
        f["sample.log"].trim().split("\n").reverse().join("\n"),
      ),
      "PASS\n",
    );
  },
);
