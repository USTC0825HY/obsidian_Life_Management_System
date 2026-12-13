// Here & Yonder • task references. Evaluated once per vault with new Function("app", source).
// Only the tail introduced by a paperclip belongs to this feature. Never reinterpret
// ordinary Markdown, embedded links, inline code or tag syntax in the task title.
const vault = app.vault;
const recentKey = "hy-task-folders-v1";
const ID = /^[a-zA-Z0-9-]+$/;
const extOk = /[.](?:md|canvas|base|pdf|png|jpe?g|gif|bmp|webp|avif|heic|mp3|m4a|wav|flac|ogg|3gp|mp4|mkv|mov|webm|ogv|docx?|xlsx?|pptx?|odt|ods|odp|csv|txt|rtf)$/i;
const native = /[.](?:md|canvas|base|pdf|png|jpe?g|gif|bmp|webp|avif|mp3|m4a|wav|flac|ogg|3gp|mp4|mkv|mov|webm|ogv)$/i;
const discard = /^(?:scripts|plugins|node_modules|__MACOSX|System Volume Information|\$RECYCLE\.BIN|desktop\.ini|thumbs\.db)$/i;
const badPart = /[\\:*?"<>|#^\[\]\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|%%|^\.|[. ]$|^\s|^(?:aux|nul|prn|con|com[1-9]|lpt[1-9])(?:\.|$)/i;
const field = value => String(value ?? "").trim();
const pathOf = target => field(target).split("#")[0];
const random = () => {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, b=>b.toString(16).padStart(2,"0")).join("");
};
const newId = () => "hy-task-" + random();
function defaultFolder(date) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error("请选择待办日期。");
  return "00_Inbox_收集箱/任务附件/" + date.slice(0,4) + "/" + date.slice(5,7) + "/" + date;
}
function allowed(path) {
  if (!path || /%(?:2e|2f|5c)/i.test(path)) return false;
  return path.split("/").every(part => part && !discard.test(part) && !badPart.test(part)
    && part !== app.vault.configDir);
}
function validateFolder(value) {
  const path = field(value);
  if (!allowed(path)) throw new Error("请选择库内普通文件夹，路径中不能含隐藏目录、上级目录或特殊字符。");
  return path;
}
function recentFolders() {
  try {
    const r = app.loadLocalStorage?.(recentKey);
    return Array.isArray(r) ? r.filter(p=>typeof p==="string" && allowed(p)).slice(0,6) : [];
  } catch { return []; }
}
function remember(folder) {
  try { app.saveLocalStorage?.(recentKey, [folder,...recentFolders().filter(p=>p!==folder)].slice(0,6)); }
  catch { /* local preferences are optional */ }
}
function cleanAlias(value) {
  const s=field(value);
  if (/[\x00-\x1f\x7f\[\]|<>\\]|%%/.test(s)) throw new Error("请用单行文字命名，去掉方括号、竖线和尖括号。");
  return s;
}
function urlOf(raw) {
  const s=field(raw);
  if (!/^https?:\/\/[^\s<>"\\]+$/i.test(s)) throw new Error("请输入以 https:// 或 http:// 开头的完整网址。");
  let u;
  try { u = new URL(s); } catch { throw new Error("网址无法识别，请检查后再试。"); }
  if (u.username || u.password) throw new Error("请移除网址中的账号和密码。");
  return u.href.replace(/[()\[\]]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
}
function name(link) {
  if (field(link.alias)) return field(link.alias);
  if (link.kind==="upload") return link.file?.name || "粘贴的图片";
  if (link.kind==="url") {
    try {return new URL(link.target).hostname;} catch {return "网址";}
  }
  const path = pathOf(link.target);
  return path.split("/").pop().replace(/\.md$/i,"") || path;
}
function validate(link) {
  const kind=link?.kind, alias=cleanAlias(link?.alias);
  if (kind==="url") return {kind, target:urlOf(link.target), alias};
  if (kind==="file") {
    const target=field(link.target);
    if (!allowed(pathOf(target)) || !extOk.test(pathOf(target)) || /[\\\[\]|\r\n<>]/.test(target))
      throw new Error("请选择支持的库内文件，不能关联系统目录或脚本。");
    return {kind,target,alias};
  }
  if (kind!=="upload" || typeof link.file?.arrayBuffer!=="function")
    throw new Error("没有读到文件，请重新选择。");
  if (!extOk.test(link.file.name || "") && !(!link.file.name && /^image\/(png|jpeg|webp|gif)$/.test(link.file.type)))
    throw new Error("暂不支持这种文件。可添加笔记、文档、图片、音视频或 PDF。");
  if (/[\\/\x00-\x1f]/.test(link.file.name || "") || /^\./.test(link.file.name || ""))
    throw new Error("请先为文件换个普通名称。");
  return {kind,file:link.file,alias};
}
function unique(links=[]) {
  const seen=new Set();
  return links.filter(link=>{
    if (!link || !field(link.target)) return false;
    const k=link.kind+":"+link.target;
    if (seen.has(k)) return false;
    seen.add(k);return true;
  });
}
function parse(raw) {
  let title = String(raw ?? "").trimEnd();
  const idMatch = /(?:^|\s)\^([a-zA-Z0-9-]+)$/.exec(title);
  if (idMatch) title=title.slice(0,idMatch.index).trimEnd();
  const base={title,links:[],taskId:idMatch?.[1]||""};
  const start=/(?:^|\s)📎\s+(?=\[)/g;
  const token=/\[\[([^\[\]|\r\n]+)(?:\|([^\[\]|\r\n]*))?\]\]|\[([^\[\]\r\n]*)\]\((https?:\/\/[^\s()<>]+)\)/iy;
  for (const m of title.matchAll(start)) {
    let i=m.index+m[0].length;
    const links=[];
    while(i<title.length) {
      token.lastIndex=i;
      const t=token.exec(title);
      if (!t) break;
      if (t[1]) {
        const part=pathOf(t[1]);
        const target = extOk.test(part) ? t[1] : part+".md"+t[1].slice(part.length);
        links.push({kind:"file",target,alias:t[2]||""});
      } else links.push({kind:"url",target:t[4],alias:t[3]||""});
      i=token.lastIndex;
      while(i<title.length && /\s/.test(title[i])) i++;
    }
    if (links.length && i===title.length) return {...base,title:title.slice(0,m.index).trimEnd(),links:unique(links)};
  }
  return base;
}
function format(title, links=[], taskId="") {
  const parts=[field(title)];
  if (taskId && !ID.test(taskId)) throw new Error("待办标识无效，请刷新后再试。");
  if (links?.length) {
    parts.push("📎");
    for (const link of unique(links.map(validate))) {
      if (link.kind==="url") parts.push("["+name(link)+"]("+link.target+")");
      else {
        const part=pathOf(link.target);
        // A double extension or mixed-case suffix is significant, including on mobile.
        const path=part.endsWith(".md") && !extOk.test(part.slice(0,-3))
          ? part.slice(0,-3)+link.target.slice(part.length) : link.target;
        parts.push("[["+path+(link.alias ? "|"+link.alias : "")+"]]");
      }
    }
  }
  if (taskId) parts.push("^"+taskId);
  return parts.join(" ");
}
function parseSource(input) {
  const t=String(input ?? "").trimEnd();
  const m=/(?:^|\s)<!--hy-from:([a-zA-Z0-9-]+)-->$/.exec(t);
  return {text:m?t.slice(0,m.index).trimEnd():t,sourceTaskId:m?.[1]||""};
}
function withSource(text,id) {
  if (!id) return text;
  if (!ID.test(id)) throw new Error("日程来源无效，请刷新后再试。");
  return field(text)+" <!--hy-from:"+id+"-->";
}

function search(query="") {
  const q=field(query).toLowerCase();
  const out=[];
  for(const file of vault.getFiles()) {
    const p=file.path;
    if(!p.toLowerCase().includes(q) || !extOk.test(p) || !allowed(p)) continue;
    out.push({kind:"file",target:p,alias:""});
    if(out.length>=60) break;
  }
  return out;
}
function folders(query="") {
  const q=field(query).toLowerCase();
  const entries=vault.getAllFolders?.() ?? vault.getAllLoadedFiles?.() ?? [];
  return entries.filter(f=>Array.isArray(f.children) && f.path.toLowerCase().includes(q) && allowed(f.path))
    .slice(0,60).map(f=>f.path);
}
const get = p => vault.getAbstractFileByPath(p);
async function makeFolder(path) {
  let key="";
  for(const seg of validateFolder(path).split("/")) {
    key=key?key+"/"+seg:seg;
    if(!get(key)) {
      try {await vault.createFolder(key);}
      catch(err) {if(!Array.isArray(get(key)?.children)) throw err;}
    }
    if(!Array.isArray(get(key)?.children)) throw new Error("保存目录被同名文件占用。");
  }
}
function basename(file,date) {
  const fallback="截图-"+date+"-"+random().slice(0,8);
  const original=file.name || fallback+"."+file.type.split("/")[1];
  const split=original.lastIndexOf(".");
  const ext=original.slice(split);
  let name=original.slice(0,split).replace(/[\\/:*?"<>|#^\[\]\x00-\x1f\u202a-\u202e\u2066-\u2069]|%%/g,"_")
    .normalize("NFC").trim().replace(/[. ]+$/,"");
  if(!name || (/^image\//.test(file.type) && /^image$/i.test(name))) name=fallback;
  if(!allowed(name+ext)) throw new Error("文件名含特殊字符，请重命名后再试。");
  return [name,ext];
}
async function sameBytes(file,binary) {
  if(!file || file.children || file.stat?.size!==binary.byteLength) return false;
  const a=new Uint8Array(binary), b=new Uint8Array(await vault.readBinary(file));
  if(a.length!==b.length) return false;
  for(let n=0;n<a.length;n++) if(a[n]!==b[n]) return false;
  return true;
}
const imported=new WeakMap();
async function importFile(file,folder,date) {
  const known=imported.get(file);
  if(known?.folder===folder && known.file===get(known.path) &&
     known.mtime===known.file.stat?.mtime && known.size===known.file.stat?.size) return known.path;
  const [base,ext]=basename(file,date);
  const data=await file.arrayBuffer();
  if(data.byteLength!==file.size && Number.isFinite(file.size)) throw new Error("文件读取不完整。");
  for(let n=1;n<=9999;n++) {
    const path=folder+"/"+base+(n===1?"":"-"+n)+ext;
    const existing=get(path) ?? vault.getAbstractFileByPathInsensitive?.(path);
    if(existing) {
      if(await sameBytes(existing,data)) return existing.path;
      continue;
    }
    // Never overwrite an item hidden from the metadata index or awaiting sync.
    if (await vault.adapter?.exists?.(path)) continue;
    let saved;
    try {saved=await vault.createBinary(path,data);}
    catch(e) {
      const conflict=get(path);
      if(!conflict) throw e;
      if(await sameBytes(conflict,data)) return conflict.path;
      continue;
    }
    imported.set(file,{folder,path,file:saved,mtime:saved.stat?.mtime,size:saved.stat?.size});
    return path;
  }
  throw new Error("同名文件太多，请更换保存目录。");
}
async function prepare(items,folder,date) {
  const input=(items||[]).map(validate);
  if(!input.some(i=>i.kind==="upload")) return unique(input);
  const dest=validateFolder(folder||defaultFolder(date));
  for(const i of input) if(i.kind==="upload") basename(i.file,date);
  await makeFolder(dest);
  const output=[];
  for(const i of input) {
    if(i.kind!=="upload") {output.push(i);continue;}
    try {
      const target=await importFile(i.file,dest,date);
      output.push({kind:"file",target,alias:i.alias});
    } catch {
      throw new Error("未能导入「"+name(i)+"」。请检查文件和存储空间。已复制的资料保留在 "+dest+"，重试会复用相同文件。");
    }
  }
  remember(dest);
  return unique(output);
}
function resolve(link,sourcePath) {
  const p=pathOf(link.target);
  if(!allowed(p) || !extOk.test(p)) return null;
  // A missing full path must not silently select a similarly named document elsewhere.
  const f=get(p) || (!p.includes("/") && app.metadataCache?.getFirstLinkpathDest?.(p,sourcePath||""));
  return f && !f.children && allowed(f.path) && extOk.test(f.path) ? f : null;
}
function exists(link,sourcePath="") {
  try {
    const valid=validate(link);
    return valid.kind!=="file" || !!resolve(valid,sourcePath);
  } catch {return false;}
}
function icon(link) {
  if(link.kind==="url") return "🔗";
  const ext=pathOf(link.target).split(".").pop().toLowerCase();
  if(/^(png|jpe?g|gif|bmp|webp|avif|heic)$/.test(ext)) return "🖼";
  if(/^(mp3|m4a|wav|flac|ogg)$/.test(ext)) return "🎧";
  if(/^(mp4|mov|webm|mkv|3gp|ogv)$/.test(ext)) return "🎞";
  if(/^(xlsx?|csv|ods)$/.test(ext)) return "📊";
  return ext==="md" ? "📘" : "📄";
}
// All content is text. Loading a list must never open a URL, resolve HTML or read an attachment.
function render(parent,items,opts={}) {
  const links=unique(items);
  if(!links.length) return;
  const doc=parent.ownerDocument??document, win=doc.defaultView??globalThis;
  const node=(p,tag,cls,text)=>{
    const e=doc.createElement(tag);
    e.className=cls;
    if(text!==undefined)e.textContent=text;
    p.appendChild(e);
    return e;
  };
  const list=node(parent,"div","hy-tl-list");
  const button=(p,cls,label,action)=>{
    const el=node(p,"button",cls,label);
    el.type="button";
    el.addEventListener("click",ev=>{ev.stopPropagation(); ev.preventDefault();action(ev);});
    return el;
  };
  for(const type of ["pointerdown","mousedown","keydown","contextmenu"])list.addEventListener(type,e=>e.stopPropagation());
  let detail=null;
  const info=(link,message="")=>{
    if(detail) detail.remove();
    detail=node(list,"div","hy-tl-detail");
    const current=detail;
    node(current,"div","hy-tl-path",(message?message+"  ":"")+link.target);
    if(exists(link,opts.sourcePath)) {
      button(current,"hy-tl-info","复制"+(link.kind==="url"?"网址":"路径"),async e=>{
        try {await win.navigator.clipboard.writeText(link.target);e.currentTarget?.blur();e.target.textContent="已复制";}
        catch {e.target.textContent="请手动复制上方文字";}
      });
    }
    button(current,"hy-tl-info","关闭",()=>{current.remove();detail=null;});
  };
  const open=async(link,e)=>{
    try {
      if(!exists(link,opts.sourcePath)) return info(link,"资料失效，请编辑原待办重新关联。");
      if(link.kind==="url") {
        win.open(urlOf(link.target),"_blank","noopener,noreferrer"); return;
      }
      const f=resolve(link,opts.sourcePath);
      if(!native.test(f.path) && typeof app.openWithDefaultApp==="function") {
        await app.openWithDefaultApp(f.path);return;
      }
      const newTab=opts.newTab||e.ctrlKey||e.metaKey;
      const sub=link.target.slice(pathOf(link.target).length);
      if(sub && app.workspace.openLinkText) await app.workspace.openLinkText(f.path+sub,opts.sourcePath||"",newTab?"tab":false);
      else await app.workspace.getLeaf(newTab?"tab":false).openFile(f);
    } catch {info(link,"当前设备无法直接打开，请复制路径后在文件管理器中查看。");}
  };
  const limit=opts.limit??3;
  function add(link) {
    const ok=exists(link,opts.sourcePath);
    const pair=node(list,"span","hy-tl-pair");
    const chip=button(pair,"hy-tl-chip"+(ok?"":" is-missing"),"",e=>open(link,e));
    chip.title=link.target;
    node(chip,"span","hy-tl-icon",ok?icon(link):"⚠");
    node(chip,"span","hy-tl-name",name(link)+(ok?"":" · 已失效"));
    const menu=button(pair,"hy-tl-info","⋯",()=>info(link,ok?"":"资料失效，请编辑原待办重新关联。"));
    menu.title="查看位置 · "+name(link);
    menu.setAttribute("aria-label",menu.title);
  }
  links.slice(0,limit).forEach(add);
  if(links.length>limit) {
    const more=button(list,"hy-tl-more","还有 "+(links.length-limit)+" 项",()=>{
      more.remove();links.slice(limit).forEach(add);
    });
  }
  return list;
}
return {parse,format,newId,parseSource,withSource,search,folders,recentFolders,validateFolder,
        defaultFolder,name,validate,prepare,unique,render,exists};
