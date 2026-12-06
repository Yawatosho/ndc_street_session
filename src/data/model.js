export function validateEntries(entries) {
  if (!Array.isArray(entries)) throw new Error('NDCデータが配列ではありません');
  const ids = new Map();
  for (const e of entries) {
    if (!e.id || ids.has(e.id) || !/^\d{3}$/.test(e.code) || !e.label?.trim() || ![1,2,3].includes(e.depth)) throw new Error('不正なNDC項目: '+e.id);
    ids.set(e.id,e);
  }
  for (const e of entries) {
    const c=ids.get(e.classId), p=ids.get(e.parentId), d=ids.get(e.divisionId);
    if (c?.depth!==1 || (e.depth===1&&(e.classId!==e.id||e.parentId!==null)) || (e.depth===2&&e.divisionId!==e.id) || (e.depth===3&&e.parentId!==e.divisionId) || (e.depth>1 && (!p || p.depth!==e.depth-1 || p.classId!==e.classId)) || (e.depth>1 && (d?.depth!==2 || d.classId!==e.classId))) throw new Error('不正なNDC階層: '+e.id);
  }
  return entries;
}
export function createCatalog(entries) {
  validateEntries(entries);
  const byId=new Map(entries.map(e=>[e.id,e]));
  // Ambiguous labels and codes are excluded within each summary-table depth.
  const pools={};
  for (const depth of [1,2,3]) {
    const all=entries.filter(e=>e.depth===depth);
    const unique=(key,value)=>all.filter(e=>e[key]===value).length===1;
    pools[depth]=all.filter(e=>unique('label',e.label)&&unique('code',e.code)&&e.label.length<=32&&!/[\[\]［］]/.test(e.label));
  }
  return {entries,byId,pools, contains:(parent,entry)=>entry.depth>parent.depth && (parent.depth===1 ? entry.classId===parent.id : entry.divisionId===parent.id)};
}
