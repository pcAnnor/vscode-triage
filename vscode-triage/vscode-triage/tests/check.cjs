// Run from repository root with Node 18+.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['rules','core'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const ctx={module:{exports:{}}};vm.runInNewContext(source,ctx);
const {rules,diagnose,report}=ctx.module.exports;
let n=0;
function test(input,expected,mode='log'){
  const ids=diagnose(input,mode).map(h=>h.id).join(',');
  assert.equal(ids,expected, input.slice(0,60));n++;
}
for(const r of rules)test(r.example,r.id);
test('ld.exe: cannot open output file test.exe: Permission denied\n终端进程启动失败(退出代码: -1)。','locked');
test('Warning: Debuggee TargetArchitecture not detected, assuming x86_64.\nThread 1 hit Breakpoint 1, main () at test.c:4','ok');
test('终端将被任务重用，按任意键关闭。','reuse');
test('unfamiliar message','');
test('fatal: not found\nBUILD_OK','');
test('a'.repeat(131073),'limit');
test(' {"a": [true, null, -1.2e2,{"url":"https://a//b"},], // ok\n"b":{},}', 'valid','config');
test('{"a":{"x":1},"b":{"x":1}}','valid','config');
test('{"a":false "b":1}','syntax','config');
test('{"a":0,{"b":1}}','syntax','config');
test('{"a":1,"a":2}','duplicate','config');
test('{"a":1,"\\u0061":2}','duplicate','config');
test('{"a":1} /*','syntax','config');
test('{"terminal.integrated.defaultProfile.windows":"MSYS2 UCRT64"}','profile','config');
test('{"terminal.integrated.env.windows":{"Path":"env"}}','env','config');
test('{"tasks":[{"group":{"kind":"build","isDefault":true}},{"group":{"kind":"build","isDefault":true}}]}','defaults','config');
test('{"__proto__":{"test":"bad"}}','valid','config');
assert(!report(diagnose('SECRET42: ModuleNotFoundError')).includes('SECRET42'));
assert(!report(diagnose('{"SECRET42":0,"SECRET42":1}','config')).includes('SECRET42'));
console.log(n+' diagnostic cases, 2 privacy assertions, '+rules.length+' rules OK');
