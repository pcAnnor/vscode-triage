'use strict';
const $=id=>document.getElementById(id);
function el(tag,content,cls){
  const node=document.createElement(tag);
  if(content!=null)node.textContent=content;
  if(cls)node.className=cls;
  return node;
}
let mode='log',current=[],revision=0;
const drafts={log:'',config:''};
const configs=[
  {group:'配置',title:'重复的终端列表',example:'{\n  "terminal.integrated.profiles.windows": {},\n  "terminal.integrated.profiles.windows": {}\n}'},
  {group:'配置',title:'漏写逗号',example:'{\n  "editor.fontSize": 15\n  "files.encoding": "utf8"\n}'},
  {group:'配置',title:'工作区终端覆盖',example:'{\n  // 项目默认终端\n  "terminal.integrated.defaultProfile.windows": "MSYS2 UCRT64",\n}'}
];
const library=[...rules,...configs];
function invalidate(label='已编辑'){
  revision++;current=[];$('export').disabled=true;$('origin').textContent=label;
  const txt=$('entry').value;
  $('count').textContent=txt.length+' 字符';
  $('cards').replaceChildren(el('article',txt.trim()?'内容已更改，点击「开始诊断」查看结果。':'输入内容，或选择一条示例开始。'));
}
function switchMode(target){
  drafts[mode]=$('entry').value;mode=target;
  $('entry').value=drafts[mode];invalidate(mode==='log'?'终端日志':'配置文件');
  for(const id of ['log','config'])$(id).setAttribute('aria-pressed',String(id===mode));
  $('hint').textContent=mode==='log'?'优先保留首条错误和完整命令。粘贴前可删去令牌、Cookie 和私人路径。':'支持 JSONC 注释和尾逗号。请每次粘贴一个完整的 VS Code 配置对象。';
  $('entry').placeholder=mode==='log'?'粘贴编译命令和报错…':'粘贴 settings.json、tasks.json 或 launch.json…';
  const picks=mode==='log'?['ld-path','gdb','module','utf8','wsl-proxy'].map(id=>rules.find(r=>r.id===id)):configs;
  $('examples').replaceChildren();
  picks.forEach((r,i)=>addExample($('examples'),r,mode==='log'?['链接失败','GDB 路径','Python 缺包','中文乱码','WSL 代理'][i]:r.title));
}
function example(r){
  switchMode(configs.includes(r)?'config':'log');$('entry').value=r.example;invalidate('示例 / '+r.group);
  run(false);
}
function addExample(parent,r,label){
  const b=el('button',label);b.onclick=()=>{
    const dest=configs.includes(r)?'config':'log';
    if((dest===mode?$('entry').value:drafts[dest]).trim() && !(dest===mode&&$('origin').textContent.startsWith('示例'))&&!confirm('替换此页已输入的内容？'))return;
    $('dialog').close();example(r);
  };parent.append(b);
}
function run(scroll=true){
  if(!$('entry').value.trim()){invalidate('等待输入');$('entry').focus();return}
  current=diagnose($('entry').value,mode);
  if(!current.length)current=[finding('unknown','待补充','没有匹配的诊断规则','请补充实际执行的命令、第一条错误及其前后几行。没有匹配结果不能证明环境正常。',[],'','info')];
  $('cards').replaceChildren();$('export').disabled=false;
  for(const r of current){
    const item=el('article');item.append(el('span',r.group+' · '+({ok:'已识别',info:'提示',warn:'建议检查'}[r.level]),'tag '+r.level),el('h3',r.title),el('p',r.why));
    if(r.steps.length){
      const list=el('ol');r.steps.forEach(s=>list.append(el('li',s)));item.append(list);
    }
    if(r.command){
      const block=el('div',null,'code'),head=el('div',null,'row'),copy=el('button','复制命令'),pre=el('pre',r.command);
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(r.command);copy.textContent='已复制'}
        catch{const range=document.createRange();range.selectNodeContents(pre);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);copy.textContent='已选中，请手动复制'}
      };
      head.append(el('span',r.shell),copy);block.append(head,pre);item.append(block);
    }
    if(r.check)item.append(el('p','验收 · '+r.check,'check'));
    $('cards').append(item);
  }
  if(scroll && window.innerWidth<=820)document.querySelector('.heading').scrollIntoView();
}
$('log').onclick=()=>switchMode('log');$('config').onclick=()=>switchMode('config');
$('entry').oninput=()=>invalidate();$('entry').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')run()};
$('clear').onclick=()=>{$('entry').value='';invalidate('等待输入');$('entry').focus()};
$('run').onclick=()=>run();
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value='';if(!file)return;
  if(file.size>524288){alert('文件超过 512 KiB，请先截取报错片段。');return}
  const rev=++revision;
  try{
    const value=await file.text();if(rev!==revision)return;
    switchMode(/\.jsonc?$/i.test(file.name)?'config':'log');$('entry').value=value;invalidate('本地文件');run();
  }catch{alert('文件读取失败，请直接粘贴文本。')}
};
$('export').onclick=()=>{
  if(!current.length)return;
  const url=URL.createObjectURL(new Blob([report(current)],{type:'text/markdown;charset=utf-8'}));
  const a=el('a');a.href=url;a.download='triage-report.md';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
function search(){
  const q=$('search').value.toLowerCase().trim();$('items').replaceChildren();
  for(const r of library)if([r.title,r.group,r.example].join(' ').toLowerCase().includes(q))addExample($('items'),r,r.group+' · '+r.title);
  if(!$('items').childElementCount)$('items').append(el('p','没有找到，试试 GCC、WSL 或 Python。'));
}
$('library').onclick=()=>{$('search').value='';search();$('dialog').showModal();$('search').focus()};
$('close').onclick=()=>$('dialog').close();$('search').oninput=search;
example(rules[0]);
