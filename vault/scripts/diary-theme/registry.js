// Asset names are part of the shipped plugin, never supplied by an import.
const entries = [
  ["qingci","青瓷墨竹","bamboo","水墨竹叶"],
  ["ocean","深海湛蓝","waves","远山海浪"],
  ["wisteria","紫藤暮色","vine","垂落紫藤"],
  ["sakura","樱花浅绯","petals","樱花枝"],
  ["amber","秋日琥珀","maple","秋日枫叶"],
  ["forest","森林松绿","pine","山间松林"],
  ["midnight","暗夜星辰","stars","月与星轨"],
  ["monochrome","极简黑白","grid","细线网格"],
  ["ustc","中国科大·红专并进","campus","孺子牛与老北门","红专并进，理实交融。"],
  ["ccnu","华中师大·忠诚博雅","laurel","桂子山与博雅广场","忠诚博雅，朴实刚毅。"],
  ["satellite","地月之间","orbit","地月与双星"]
].map(([id,name,art,artName,motto])=>({id,name,art,artName,motto}));
const defaults = {
  "schemaVersion": 1,
  "shared": {
    "theme": "qingci",
    "decoration": "auto",
    "enabled": null,
    "opacity": null,
    "panel": null,
    "sidebar": true,
    "paper": true,
    "calendar": true,
    "plain": false
  },
  "ribbon": true,
  "notifications": true,
  "favorites": [],
  "custom": []
};
const base = "scripts/diary-theme/";
const orbitHomeSlots = ["home-earth", "home-satellite", "home-satellite-compact", "home-lunar", "home-north", "home-north-small"];
const clone = obj => JSON.parse(JSON.stringify(obj));
function registry(adapter, validate) {
  const definitions = new Map(), pictures = new Map(), pending = new Map();
  async function get(id) {
    if (!entries.some(e=>e.id === id)) throw Error("未登记的主题");
    if (definitions.has(id)) return definitions.get(id);
    if (!pending.has(id)) pending.set(id,(async()=>{
      const theme = validate(JSON.parse(await adapter.read(base+"themes/"+id+".json")));
      if (theme.base !== id) throw Error("配色编号不一致");
      definitions.set(id,theme);
      return theme;
    })().finally(()=>pending.delete(id)));
    return pending.get(id);
  }
  async function art(id) {
    const entry = entries.find(item=>item.art===id);
    if (!entry) return {};
    if (id==="bamboo") return {paper:"var(--hy-cal-bamboo,none)",calendar:"var(--hy-cal-bamboo,none)",sidebar:"var(--hu-bamboo-edge,none)"};
    if (!pictures.has(id)) pictures.set(id,(async()=>{
      const result = {};
      const slots=["paper","sidebar","calendar"];
      if (id==="orbit") slots.push(...orbitHomeSlots);
      await Promise.all(slots.map(async pos=>{
        const path=base+"assets/"+entry.id+"/"+pos+".svg";
        try {
          if (await adapter.exists(path)) {
            const url=adapter.getResourcePath(path);
            if (url && !/["\n\r]/.test(url)) result[pos]='url("'+url+'")';
          }
        } catch (_) { /* Missing ornament never prevents switching. */ }
      }));
      if (slots.some(pos=>!result[pos])) pictures.delete(id);
      return result;
    })());
    return pictures.get(id);
  }
  return {get,art,clear(){pictures.clear();definitions.clear();}};
}
return {entries,defaults,clone,registry,orbitHomeSlots};
