// Offline smoke test of event handlers in the standalone build. No browser required.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync('VSCode-Triage.html', 'utf8');
const nodes = new Map();
class Element {
  constructor(){
    this.value = this.textContent = '';
    this.children = [];
  }
  append(...children){ this.children.push(...children); }
  replaceChildren(...children){ this.children = children; }
  get childElementCount(){ return this.children.length; }
  setAttribute(name, value){ this[name]=value; }
  focus(){}
  click(){ this.onclick?.(); }
  close(){ this.open=false; }
  showModal(){ this.open=true; }
  remove(){}
  text(){ return [this.textContent, ...this.children.map(c=>c.text())].join(' '); }
}
for(const m of html.matchAll(/ id="([a-z]+)"/g)) nodes.set(m[1],new Element());
const get = id=>nodes.get(id);
let blob;
const context = {
  document:{getElementById:get, createElement:()=>new Element(), body:new Element()},
  window:{innerWidth:1200}, Blob, URL:{createObjectURL(b){blob=b;return 'blob:test'}},
  setTimeout(){}, confirm(){return true}, alert(msg){throw Error(msg)}
};
vm.createContext(context);
for(const match of html.matchAll(/<script>([\s\S]+?)<\/script>/g)){
  vm.runInContext(match[1],context);
}
const result = () => get('cards').text();
assert.match(result(),/链接器/);
get('clear').click();
get('entry').value='ModuleNotFoundError: private-name';
get('entry').oninput();
assert(get('export').disabled);
get('entry').onkeydown({key:'Enter',ctrlKey:true});
assert.match(result(),/解释器/);
get('export').click();
get('config').click();
get('entry').value='{"x":1,"x":2}';
get('run').click();
assert.match(result(),/重复键/);
get('log').click();
assert.match(get('entry').value,/private-name/);
get('library').click();
get('search').value='WSL';
get('search').oninput();
get('items').children[0].click();
assert.match(result(),/WSL/);
assert(!get('dialog').open);
async function checkFile(){
  assert(!(await blob.text()).includes('private-name'));
  get('file').files=[{name:'settings.json',text:async()=>'{"font": 1,}'}];
  await get('file').onchange();
  assert.match(result(),/语法检查通过/);
  console.log('Offline UI smoke tests passed (simulated DOM).');
}
checkFile().catch(err=>{console.error(err);process.exitCode=1});
