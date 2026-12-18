'use strict';
function finding(id,group,title,why,steps=[],check='',level='warn') {
  return {id,group,title,why,steps,check,level};
}
function analyzeLog(input) {
  const log = input.replace(/\u001b\[[\d;?]*[ -/]*[@-~]/g,'');
  const hits = rules.filter(r=> r.pattern.test(log));
  const compile = ['ld-path','locked','main','symbol','header','compile','dll','gcc-missing'];
  const specific = hits.some(h=>compile.includes(h.id));
  const filtered = hits.filter(h=>{
    if (specific && ['terminal','prelaunch'].includes(h.id)) return false;
    if (h.id==='symbol' && hits.some(i=>i.id==='main')) return false;
    if (h.id==='module' && hits.some(i=>i.id==='kernel')) return false;
    return true;
  }).map(h=>({...h,level:['terminal','utf8'].includes(h.id)?'info':'warn'}));
  if(filtered.length) return filtered.sort((a,b)=>Number(a.level==='info')-Number(b.level==='info'));
  if(/(?:error:|fatal:|traceback|错误[:：]|失败|exit code[: ]+[1-9])/i.test(log)) return [];
  const ok = [
    [/hit Breakpoint \d+/i,'已命中 GDB 断点','当前程序已暂停。用 F10 单步执行，F5 继续。'],
    [/GPU computation OK/i,'GPU 测试已完成','该日志表明本次 GPU 测试执行到了结束标记。'],
    [/working tree clean/i,'Git 工作区干净','本地没有待提交的变化。远程权限需要单独测试。'],
    [/GCC_BUILD_OK|\bBUILD_OK\b/,'检测到程序输出标记','请核对运行的是本次构建生成的文件。']
  ].find(([p])=>p.test(log));
  if(ok) return [finding('ok','状态',ok[1],ok[2],[],'','ok')];
  if(/终端将被任务重用|terminal will be reused/i.test(log))
    return [finding('reuse','状态','终端重用提示不代表失败','请核对编译退出码、产物路径及修改时间。没有其他输出时不能仅据此确认构建成功。',[],'','info')];
  return [];
}

// Recursive descent for the VS Code JSONC subset. No evaluation or error excerpts.
function inspectConfig(s) {
  let p=0,line=1;
  const out=[];
  function bad(msg){throw new SyntaxError('第 '+line+' 行 · '+msg)}
  function step(){if(s[p++]==='\n') line++}
  function skip(){
    while(p<s.length){
      if(/\s/.test(s[p])) step();
      else if(s.startsWith('//',p)){while(p<s.length&&s[p]!=='\n')step()}
      else if(s.startsWith('/*',p)){
        p+=2;while(p<s.length&&!s.startsWith('*/',p))step();
        if(p>=s.length) bad('块注释未闭合');p+=2;
      }else break;
    }
  }
  function str(){
    const start=p++;
    while(p<s.length){
      if(s[p]==='"'){
        p++;
        try{return JSON.parse(s.slice(start,p))}catch{bad('字符串转义错误，请检查 Windows 路径的双反斜杠')}
      }
      if(s[p]==='\n')bad('字符串缺少结束引号');
      if(s[p]==='\\')p++;
      step();
    }
    bad('字符串未闭合');
  }
  function value(depth){
    if(depth>90)bad('嵌套过深，请分段检查');
    skip(); const c=s[p];
    if(c==='"') return str();
    if(c==='{'||c==='['){
      const obj=c==='{', end=obj?'}':']', result=obj?Object.create(null):[];
      const keys=new Map(); p++; skip();
      while(s[p]!==end){
        if(p>=s.length)bad('缺少 '+end);
        if(obj){
          if(s[p]!=='"') bad('需要带双引号的键名，请检查多余的左花括号');
          const n=line,k=str();skip();
          if(keys.has(k)&&out.length<20)out.push(finding('duplicate','JSONC','第 '+n+' 行有重复键','同一对象的第 '+keys.get(k)+' 行已经定义了这个键。',['合并两个键的值，保留一个定义。']));
          keys.set(k,n);
          if(s[p]!==':')bad('键名后缺少冒号');
          p++;result[k]=value(depth+1);
        }else result.push(value(depth+1));
        skip();if(s[p]===end)break;
        if(s[p]!==',')bad('检查上一个值后的逗号或缺失的 '+end);
        p++;skip();
      }
      p++;return result;
    }
    const token=/(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;
    token.lastIndex=p;const m=token.exec(s);
    if(!m)bad('缺少合法的值');p=token.lastIndex;return JSON.parse(m[0]);
  }
  try{
    const cfg=value(0);skip();
    if(p!==s.length)bad('根对象后还有内容，检查多余的括号或第二个对象');
    if(!cfg || typeof cfg!=='object'||Array.isArray(cfg))bad('请提供 settings、tasks 或 launch 的根对象');
    const def=cfg['terminal.integrated.defaultProfile.windows'];
    if(def)out.push(finding('profile','终端','此文件指定了 Windows 默认终端','若这是工作区设置，它会优先于用户设置。当前窗口可能仍在复用旧终端。',['比对两个层级的同名设置。希望继承用户设置时，仅移除工作区的该项。','新建终端后运行 chcp.com 检查实际代码页。'],'','info'));
    if(Object.keys(cfg['terminal.integrated.env.windows']||{}).some(k=>/^path$/i.test(k)))
      out.push(finding('env','终端','终端环境覆盖了 PATH','检查是否遗漏原 PATH 或将 Conda 与 MSYS2 的库目录同时提前。',['比较普通终端和集成终端的 where.exe gcc 与 where.exe python。']));
    if(Array.isArray(cfg.tasks)){
      const defaults=cfg.tasks.filter(t=>t?.group?.kind==='build'&&t.group.isDefault);
      if(defaults.length>1)out.push(finding('defaults','构建','多个默认构建任务','只保留一个默认任务，或在调试配置里明确指定 label。'));
      const old=cfg.tasks.some(t=>Array.isArray(t?.args)&&t.args.some(a=>typeof a==='string'&&a.includes('${fileDirname}')&&a.includes('.exe')));
      if(old)out.push(finding('absolute','构建','输出参数包含绝对目录','这是合法写法。仅当链接器报告中文路径乱码时，才尝试将 cwd 设为源文件目录并改用相对输出名。',[],'','info'));
    }
    if(!out.length)out.push(finding('valid','JSONC','语法检查通过','未发现重复键。这里只检查语法和部分常见设置，未校验扩展架构、实际路径或其他设置层级。',[],'','ok'));
  }catch(e){out.unshift(finding('syntax','JSONC',e instanceof SyntaxError?e.message:'无法解析配置','先检查标记行及上一行，修复后再检查。',['保留原文件备份。对象内部用逗号分隔设置，整个文件只保留一个根对象。']))}
  return out;
}
function diagnose(input,mode='log'){
  if(input.length>131072) return [finding('limit','输入','内容过长','请裁剪到 128 Ki 个字符以内。',[],'','info')];
  if(!input.trim()) return [];
  return mode==='config'?inspectConfig(input):analyzeLog(input);
}
function report(list){
  return ['# VS Code 诊断建议','仅含预设规则与示例命令，未附原始输入。',...list.map(r=>
    ['## '+r.title,r.why,...r.steps.map((s,i)=>(i+1)+'. '+s),r.command?r.shell+'\n\n~~~\n'+r.command+'\n~~~':'',r.check?'验收 · '+r.check:''].filter(Boolean).join('\n\n')
  )].join('\n\n');
}
if(typeof module!=='undefined')module.exports={rules,diagnose,report};
