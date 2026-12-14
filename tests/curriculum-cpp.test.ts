import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cppIndex } from "../src/content/cpp-index";
import { cppLabs } from "../src/content/cpp-labs";
import { tracks } from "../src/content/catalog";

// Only these repository-controlled programs run in this test. Never load a
// submitted answer, app database, URL or dynamic student code here.
const references: Record<string, string> = {
  "sum-pair": "long long a,b; cin>>a>>b; cout<<a+b;",
  "count-positive": "int n,x,k=0; cin>>n; while(n--){cin>>x; k+=x>0;} cout<<k;",
  "split-seconds": "long long s; cin>>s; cout<<s/60<<' '<<s%60;",
  "outside-band":
    'int x; cin>>x; cout<<(x<0||x>100?"ERROR":x<30?"LOW":x>80?"HIGH":"OK");',
  "longest-run":
    "int n,x,k=0,m=0; cin>>n; while(n--){cin>>x; k=x?0:k+1; m=max(k,m);} cout<<m;",
  "invert-bounds": String.raw`auto order=[](int& a,int& b){if(a>b)swap(a,b);}; for(int i=0;i<2;++i){int a,b;cin>>a>>b;order(a,b);cout<<a<<' '<<b<<'\n';}`,
  "sample-span":
    'int n; cin>>n; vector<long long> v(n); for(auto& x:v)cin>>x; if(v.empty())cout<<"EMPTY";else cout<<*max_element(v.begin(),v.end())-*min_element(v.begin(),v.end());',
  "most-frequent":
    "int n,x; cin>>n; map<int,int> counts; while(n--){cin>>x;++counts[x];} int best=0,node=0;for(auto [k,v]:counts){if(v>best){best=v;node=k;}}cout<<node<<' '<<best;",
  "first-at-least":
    "int n,x;cin>>n>>x;vector<int>a(n);for(int&v:a)cin>>v;auto p=lower_bound(a.begin(),a.end(),x);cout<<(p==a.end()?-1:p-a.begin());",
  "restore-order":
    'int n;cin>>n;vector<pair<int,string>> tasks(n);for(auto& t:tasks)cin>>t.first>>t.second;stable_sort(tasks.begin(),tasks.end(),[](auto& a,auto& b){return a.first>b.first;});for(int i=0;i<n;++i)cout<<(i?" ":"")<<tasks[i].second;',
};
test("Публичный индекс C++ соответствует серверным задачам и урокам", () => {
  const cpp = tracks.find((t) => t.id === "cpp")!;
  assert.equal(new Set(cppIndex.map((l) => l.id)).size, cppLabs.length);
  assert.deepEqual(
    cppIndex.map((l) => l.id),
    cppLabs.map((l) => l.id),
  );
  for (const lab of cppIndex) {
    const match = cppLabs.find((l) => l.id === lab.id)!;
    assert.equal(lab.title, match.title);
    assert.ok(
      cpp.lessons.some((l) => l.id === lab.lesson),
      lab.lesson,
    );
    assert.ok(references[lab.id]);
    assert.ok(match.cases.length >= 3);
    assert.equal(
      new Set([match.sample, ...match.cases].map((c) => c.input)).size,
      match.cases.length + 1,
      lab.id,
    );
  }
});
const compiler = spawnSync("g++", ["--version"]).status === 0;
test(
  "C++17: собственные эталоны на примерах и закрытых наборах",
  { skip: compiler ? false : "нет g++" },
  () => {
    const cwd = mkdtempSync(join(tmpdir(), "academy-reference-"));
    try {
      const branches = Object.entries(references)
        .map(([id, code]) => 'if(task=="' + id + '"){' + code + " return 0;}")
        .join("\n");
      const source =
        ["iostream", "vector", "algorithm", "string", "map", "utility"]
          .map((h) => "#include <" + h + ">")
          .join("\n") +
        "\nusing namespace std; int main(int argc,char** argv){if(argc!=2)return 1;string task=argv[1];" +
        branches +
        "return 2;}";
      const result = spawnSync(
        "g++",
        [
          "-std=c++17",
          "-Werror",
          "-Wall",
          "-Wextra",
          "-pedantic",
          "-x",
          "c++",
          "-",
          "-o",
          "check",
        ],
        { cwd, encoding: "utf8", input: source, timeout: 30000 },
      );
      assert.equal(result.status, 0, result.stderr);
      for (const lab of cppLabs)
        for (const { input, output } of [lab.sample, ...lab.cases]) {
          const actual = spawnSync(join(cwd, "check"), [lab.id], {
            cwd,
            encoding: "utf8",
            input,
            timeout: 2000,
          });
          assert.equal(actual.status, 0, lab.id);
          assert.equal(
            actual.stdout.trimEnd(),
            output.trimEnd(),
            lab.id + " : " + input,
          );
        }
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  },
);
