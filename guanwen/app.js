'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls='', value='') => {
  const item = document.createElement(tag);
  item.className=cls;
  item.textContent=value;
  return item;
};
const btn=(text,fn,cls='')=>{const b=el('button',cls,text); b.onclick=fn;return b};
const chars=s=>Array.from(String(s??'').replace(/\s/gu,''));
const pad=n=>String(n).padStart(2,'0');
const types={AncientBook:'古籍',JianDu:'简牍',Calligraphy:'书法',Inscription:'碑刻',Silk:'帛书',Oracle:'甲骨',BronzeInscription:'青铜铭文'};
const canvas=$('page'),ctx=canvas.getContext('2d'),stage=$('stage'),panel=$('panel');
const sourceText='山中多雨每至春暮雲氣入戶几案皆潤取架上舊書次第曝之見卷末小字云昔人讀書不求速成必先觀其行款次察其點畫有漫漶者姑闕之待他日更考焉檐前新竹數竿風至則清聲滿室因記所見以示同學';
const documents={};
let mode=location.hash==='#parallel'?'parallel':'alone', pageIndex=0, selected=0,tab=0,marks=true,order=false,selecting=false;
let zoom=1,dx=0,dy=0,drag=null,scale=1,x0=0,y0=0;
const book=()=>documents[mode], page=()=>book().pages[pageIndex], cell=()=>page().items[selected];
const changes=()=>page().items.filter(c=>c.issue);
const edited=p=>p.items.map(c=>c.decision?.text??c.base).join('');
const dirty=b=>b?.pages.some(p=>p.undo.length||p.reviewed);
const matrix=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
function specimen(){
  const img=matrix(1310,1390),g=img.getContext('2d'),boxes=[];
  let seed=1971;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const shade=g.createLinearGradient(0,0,1310,1390);
  ['#e0c99a','#f5e6c4','#eee1bb','#e2cda2'].forEach((c,i)=>shade.addColorStop(i/3,c));
  g.fillStyle=shade;g.fillRect(0,0,1310,1390);
  for(let j=0;j<120000;j++){
    g.fillStyle=rand()>.4?'#88572814':'#fff7c43b';
    g.fillRect(rand()*1310,rand()*1390,1+rand()*5,rand()*2.8);
  }
  for(const x of [82,676,1180]){
    const fold=g.createLinearGradient(x-27,0,x+17,0);
    ['#60381000','#774c2011','#fff4cd40','#66371600'].forEach((c,i)=>fold.addColorStop(i/3,c));
    g.fillStyle=fold;g.fillRect(x-27,0,44,1390);
  }
  g.lineWidth=6;g.strokeStyle='#45311eb8';g.strokeRect(83,81,1144,1228);
  g.lineWidth=2.4;g.strokeRect(95,93,1120,1204);
  for(let i=1;i<9;i++){g.strokeStyle='#67361870';g.lineWidth=1.8;g.beginPath();g.moveTo(95+i*124.44,93);g.lineTo(95+i*124.44,1297);g.stroke()}
  const ink=(v,x,y,size)=>{
    g.save();g.translate(x,y);g.rotate((rand()-.5)*.064);g.font='600 '+size+'px "Kaiti SC","KaiTi","Noto Serif CJK SC",serif';
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#272215';g.globalAlpha=.83+rand()*.16;g.fillText(v,0,0);g.restore();
  };
  chars(sourceText).forEach((v,i)=>{
    const x=1153-Math.floor(i/12)*124.44,y=145+99.7*(i%12);
    boxes.push([x-48,y-49,x+48,y+48]);
    ink(v,x+rand()*5-2,y+rand()*4-3,82+rand()*6);
  });
  chars('溪山讀書記').forEach((v,i)=>ink(v,157,194+i*86,65));
  chars('卷一').forEach((v,i)=>ink(v,157,720+i*60,46));
  g.save();g.translate(268,1164);g.rotate(-.032);g.fillStyle='#a03120c9';g.fillRect(-49,-89,98,178);
  g.strokeStyle='#efdebb';g.lineWidth=3;g.strokeRect(-42,-80,84,160);
  g.fillStyle='#f6e6b8';g.font='700 67px "Noto Serif CJK SC",serif';g.textAlign='center';
  g.fillText('觀',0,-11);g.fillText('文',0,63);g.restore();
  return {img,boxes};
}
function item(base,alt=base,box=null){
  return {base,alt,box,issue:base!==alt,decision:null};
}
function demo(){
  const {img,boxes}=specimen();
  const plans=mode==='alone'?
    [['暮','幕','暮','暮'],['末','未','末','未'],['畫','晝','畫','畫'],['清','晴','清','清']]:
    [['暮','暮','晚'],['雲','雲','云'],['讀','讀','觀'],['竹','竹','篁']];
  const a=chars(sourceText),items=a.map((v,i)=>item(v,v,boxes[i]));
  for(const [v,base,alt,second] of plans){
    const n=a.indexOf(v),c=items[n];
    Object.assign(c,{base,alt,issue:true});
    if(mode==='alone'){
      c.steps=[['扩边看笔画',alt],['增强明暗',second]];
      c.verdict=second===alt?'两次复读相同，建议对照原字后再决定。':'两次读法有分歧，建议暂时存疑。';
    }
  }
  return {title:'溪山讀書記',demo:true,pages:[{img,items,undo:[],source:'demo',carrier:'古籍',order:'竖排右起'}]};
}
// Align by Unicode code point. Insertions occupy their own slot and never shift image coordinates.
function align(base,ref){
  const n=base.length,m=ref.length;
  if(!m)return base.map(v=>item(v));
  if(n*m>5000000)throw Error('对读文字过长，请按页分段导入。');
  const d=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=0;i<=n;i++)d[i][0]=i;
  for(let j=0;j<=m;j++)d[0][j]=j;
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(base[i-1]!==ref[j-1]));
  const out=[];let i=n,j=m;
  while(i||j){
    if(i&&j&&d[i][j]===d[i-1][j-1]+Number(base[i-1]!==ref[j-1]))out.push(item(base[--i],ref[--j]));
    else if(j&&d[i][j]===d[i][j-1]+1)out.push(item('',ref[--j]));
    else out.push(item(base[--i],''));
  }
  return out.reverse();
}
function layout(){
  const img=page()?.img;
  canvas.hidden=!img;$('empty').hidden=!!img;
  for(const key of ['select','fit','plus','minus','marks'])$(key).disabled=!img||tab===5&&['select','marks'].includes(key);
  $('order').disabled=tab===5||!img||!(page().order||page().mappedOrder);
  if(inReview())for(const key of ['select','marks','order'])$(key).disabled=true;
  if(!img)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  scale=Math.min((w-38)/img.width,(h-38)/img.height)*zoom;
  dx=Math.max(-img.width*scale/2,Math.min(dx,img.width*scale/2));
  dy=Math.max(-img.height*scale/2,Math.min(dy,img.height*scale/2));
  x0=(w-img.width*scale)/2+dx;y0=(h-img.height*scale)/2+dy;
  canvas.style.transform='translate('+x0+'px,'+y0+'px) scale('+scale+')';
  $('fit').textContent=Math.round(zoom*100)+'%';
}
function draw(){
  layout();
  const {img,items}=page();
  if(!img)return;
  if(canvas.width!==img.width||canvas.height!==img.height){canvas.width=img.width;canvas.height=img.height}
  ctx.drawImage(img,0,0);
  if(inReview()){drawReview();return}
  if(tab===5){ctx.setLineDash([]);markGlyphs();return}
  items.forEach((c,i)=>{
    if(!c.box||(!(marks&&c.issue)&&i!==selected))return;
    const [l,t,r,b]=c.box,color=c.decision?'#246753':'#ab3925';
    ctx.fillStyle=color+(selected===i?'2e':'0b');ctx.fillRect(l,t,r-l,b-t);
    ctx.strokeStyle=color;ctx.lineWidth=(i===selected?2.5:1.25)/scale;
    ctx.setLineDash(i===selected?[]:[4/scale,3/scale]);ctx.strokeRect(l,t,r-l,b-t);
  });
  ctx.setLineDash([]);
  if(order&&page().mappedOrder){
    // An index is a verified text alignment, never a geometric rank.
    const aligned=items.map((c,i)=>[c,i]).filter(([c])=>c.box);
    const gap=Math.max(1,Math.ceil(aligned.length/18));
    let previous=[];
    for(let k=0;k<aligned.length;k+=gap){
      const [c,i]=aligned[k], [x,y,r,b]=c.box;
      const mid=(x+r)/2,top=(y+b)/2;
      if(previous.some(([u,v])=>Math.hypot(u-mid,v-top)*scale<32))continue;
      previous.push([mid,top]);
      const w=String(i+1).length*7+10;
      ctx.fillStyle='#225b50ec';ctx.fillRect(mid-w/scale/2,top-9/scale,w/scale,18/scale);
      ctx.textAlign='center';ctx.font='bold '+(11/scale)+'px sans-serif';ctx.fillStyle='#fff';
      ctx.fillText(i+1,mid,top+4/scale);
    }
  }
  if(order&&page().order){
    for(let i=0;i<8;i++){
      const x=1153-124.44*i;
      ctx.fillStyle='#275e52';ctx.beginPath();ctx.arc(x,51,31,0,2*Math.PI);ctx.fill();
      ctx.fillStyle='white';ctx.font='bold 38px sans-serif';ctx.textAlign='center';ctx.fillText(i+1,x,64);
    }
  }
}
function crop(box,kind){
  const out=matrix(156,156),g=out.getContext('2d',{willReadFrequently:true});
  let [x,y,r,b]=box;
  const w=r-x,h=b-y,m=kind===1?.11:0,a=Math.max(w,h)*(1+2*m);
  g.fillStyle='#f1ecde';g.fillRect(0,0,156,156);
  g.drawImage(page().img,(x+r-a)/2,(y+b-a)/2,a,a,0,0,156,156);
  if(kind===2){
    const pixels=g.getImageData(0,0,156,156),v=pixels.data;
    let lo=255,hi=0;
    for(let j=0;j<v.length;j+=4){
      v[j]=.299*v[j]+.587*v[j+1]+.114*v[j+2];
      lo=Math.min(lo,v[j]);hi=Math.max(hi,v[j]);
    }
    if(hi>lo)for(let j=0;j<v.length;j+=4)v[j]=v[j+1]=v[j+2]=255*(v[j]-lo)/(hi-lo);
    g.putImageData(pixels,0,0);
  }
  return out;
}
function focusAt(i,destination=0){
  selected=i;tab=destination;
  if(zoom>1&&cell().box&&page().img){
    const [x,y,r,b]=cell().box;
    dx=(page().img.width-x-r)*scale/2;dy=(page().img.height-y-b)*scale/2;
  }
  render();
}
function saveChange(patch){
  const c=cell();
  page().undo.push([selected,{decision:c.decision,box:c.box,issue:c.issue}]);
  page().reviewed=false;
  Object.assign(c,patch);
  render();
}
function decide(kind,text){
  saveChange({decision:{kind,text,note:$('note').value.trim()}});
}
function context(c){
  const line=el('div','context');
  const part=a=>a.map(c=>c.base?compactLabel(c.base):'').join('');
  line.append(part(page().items.slice(Math.max(0,selected-5),selected)),el('mark','',compactLabel(c.base)),part(page().items.slice(selected+1,selected+6)));
  panel.append(line);
}
// A local shape comparator for user-specified candidates. No surrounding text enters the comparison.
function silhouette(source){
  const c=matrix(80,80),g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(source,0,0,80,80);
  const pix=g.getImageData(0,0,80,80).data;
  const gray=Array.from({length:6400},(_,i)=>pix[i*4+1]);
  const level=(Math.min(...gray)+Math.max(...gray))*.5;
  const inverted=gray.filter(x=>x<level).length>3200;
  let l=80,t=80,r=0,b=0;
  for(let y=1;y<79;y++)for(let x=1;x<79;x++){
    const ink=(gray[80*y+x]<level)!==inverted;
    if(ink){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y)}
  }
  if(l>=r||t>=b)return null;
  const a=new Float32Array(16*16);
  for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
    const idx=16*Math.floor((y-t)*16/(b-t+1))+Math.floor((x-l)*16/(r-l+1));
    if((gray[80*y+x]<level)!==inverted)a[idx]++;
  }
  const norm=Math.hypot(...a);
  return norm?a.map(n=>n/norm):null;
}
function compareShapes(patch,candidates){
  const target=silhouette(patch);
  if(!target)return [];
  const surface=matrix(120,120),g=surface.getContext('2d');
  g.font='600 94px "Kaiti SC","KaiTi","Noto Serif CJK SC",serif';
  g.textBaseline='middle';g.textAlign='center';
  const results=[];
  for(const ch of new Set(chars(candidates).filter(v=>/\p{Script=Han}/u.test(v)))){
    g.fillStyle='white';g.fillRect(0,0,120,120);
    g.fillStyle='black';g.fillText(ch,60,60);
    const mask=silhouette(surface);
    if(mask)results.push({ch,sim:target.reduce((s,v,i)=>s+v*mask[i],0)});
    if(results.length===64)break;
  }
  return results.sort((a,b)=>b.sim-a.sim);
}
function shapePanel(c,manual){
  const details=el('details','shape'),area=el('div','manual'),input=el('input'),result=el('div','pills');
  input.placeholder='输入要比较的候选字';input.maxLength=128;input.ariaLabel='候选字';
  input.value=[...new Set([c.base,c.alt,...(c.steps||[]).map(z=>z[1])])].join('');
  const compare=btn('比较字形',()=>{
    const ranks=compareShapes(crop(c.box,0),input.value);
    result.replaceChildren(...ranks.slice(0,6).map(({ch,sim})=>btn(ch+' '+sim.toFixed(2),()=>{
      manual.parentElement.hidden=false;manual.value=ch;manual.focus();
    })));
    if(!ranks.length)result.textContent='请检查字框和候选字。';
  },'light');
  area.append(input,compare);
  details.append(el('summary','','用本机字体比形'),el('p','','将所选原字与输入的候选字逐个比较，最多 64 字。数值表示墨迹分布的相似度，受字体和缺字影响。点击候选填入自录栏。'),area,result);
  panel.append(details);
}

function examine(){
  const c=cell(),issues=changes(),head=el('div','row');
  head.append(el('h2','',mode==='alone'?'逐字核验':'异文对读'),el('small','',issues.length+' 处'+(mode==='alone'?'疑字':'异文')+' · 第 '+(selected+1)+' 位'));
  panel.append(head);
  const pills=el('div','pills');
  issues.forEach(z=>pills.append(btn(outcome(z),()=>focusAt(page().items.indexOf(z)),z===c?'active':z.decision?'done':'')));
  if(issues.length)panel.append(pills);
  context(c);
  if(page().source==='missing'){panel.append(el('p','',machineReason(c,page())));return}
  const tiles=el('div','tiles');
  const addTile=(name,text,kind)=>{
    const tile=el('div','tile');
    tile.append(page().img&&c.box&&kind!=null?crop(c.box,kind):el('div','big',compactLabel(text)),el('small','',name));
    if(text!=null&&kind!=null&&c.box&&page().img)tile.append(el('strong','',text||'∅'));
    tiles.append(tile);
  };
  if(mode==='alone'){
    addTile('底稿',c.base,0);
    for(let j=0;j<2;j++){
      const step=c.steps?.[j],name=step?.[0]||(j?'增强明暗':'扩边看笔画');
      if(step||c.box&&page().img)addTile(name,step?.[1],name.includes('明暗')?2:name.includes('扩边')?1:null);
      else addTile(j?(hasReview()?'我的校本':'人工校本'):'候选',j?(c.decision?.text??c.base):c.alt);
    }
  }else{
    addTile('底稿',c.base,0);addTile(page().source==='model'?'校勘稿':'参校读法',c.alt);addTile(hasReview()?'我的校本':'人工校本',c.decision?.text??c.base);
  }
  panel.append(tiles);
  if(c.base.length>12||c.alt.length>12){
    const full=el('details','longVariant');
    full.append(el('summary','','展开完整异文'),el('p','','底稿　'+(c.base||'∅')),el('p','','候选　'+(c.alt||'∅')));
    panel.append(full);
  }
  const hint=c.decision?'已'+c.decision.kind+'　'+(hasReview()?'我的校本':'校本')+'记作「'+(c.decision.text||'删')+'」':
    c.verdict||(mode==='parallel'?'参校本仅供对读，请依原件取舍。∅ 表示此处无字。':c.box?'对照原形与处理后的字图，读法不明时可暂存疑。':'可先选择底稿字，再用「框选」在原件上标出其位置。');
  panel.append(el('div','note',hint));
  if(hasReview())panel.append(reviewJump());
  if(mode==='alone'){
    if(c.glyphs?.length||isFixed(page()))panel.append(el('p','',describeGlyph(c,page())));
    glyphLink(c,page());
    if(page().img&&c.box&&$('customReading'))shapePanel(c,$('customReading'));
  }
}
function trace(){
  const p=page(),c=cell(),steps=el('div');
  statusCard(p,c);
  function entry(title,value){
    const e=el('div','trace');e.append(el('h3','',title),el('p','',value));steps.append(e);
    return e;
  }
  entry('01　观形与读序',p.detail||(p.order?'示例为竖排右起。点击左上方「读序」查看列序。':'仅显示已定位的字框。混排、甲骨和环铭请核对原图。'));
  if(p.source==='missing'){
    entry('02　初读',machineReason(c,p));panel.append(steps);return;
  }
  entry('02　初读','底稿「'+(c.base||'空')+'」。'+(book().demo?'这里使用自拟的演示稿。':book().archive?'内容来自历史机器底稿。':'内容来自本次导入。')+(c.single?' 字框单字读作「'+c.single+'」。':''));
  if(mode==='alone'){
    const shape=entry('03　比形',describeGlyph(c,p));
    glyphLink(c,p,shape);
    const report=c.steps?.map(([name,v])=>name+'读作「'+v+'」').join('，');
    entry('04　疑字复核',(report?report+'。':p.stop&&!p.hasChecks?'本页未追加复读。'+p.stop+'。':'此字没有单独的复读记录。')+(p.policy||''));
  }else entry('03　对读',p.source==='draft'?'未附参校读法。':'底稿「'+(c.base||'空')+'」　'+(p.source==='model'?'校勘稿':'参校本')+'「'+(c.alt||'空')+'」。');
  entry(sourceLabel(p)+'　'+outcome(c,p),machineReason(c,p));
  entry('专家终审',c.decision?manualLabel(c)+(c.decision.note?'　'+c.decision.note:''):c.issue?'此处待人工确认。':p.reviewed?'本页已终审，此处无单独批注。':'此处未添加人工批注。');
  panel.append(steps);
}
// Historical recommendations never depend on whether someone clicked a decision.
const changed=c=>c.base!==c.alt;
const machineText=p=>p.items.map(c=>c.alt).join('');
const originalText=p=>p.items.map(c=>c.base).join('');
const isDoubt=c=>c.decision?.kind==='存疑'||c.decision?.text==='□';
const manualLabel=c=>c.decision?c.decision.kind+' · '+(c.decision.text||'删去'):'待人工确认';
const machineSource=p=>p.source||'model';
const sourceLabel=p=>({model:'机器校订',reference:'参校对读',draft:'仅有底稿',missing:'无识读稿',demo:'演示读法'})[machineSource(p)];
function outcome(c,p=page()){
  if(machineSource(p)==='missing')return '没有可用读法';
  if(machineSource(p)==='draft')return '仅录入底稿，未生成校订稿';
  if(!changed(c)){
    if(c.steps?.length)return '复核后保留「'+compactLabel(c.base)+'」';
    return '两稿一致「'+compactLabel(c.base)+'」';
  }
  if(!c.base)return '补入「'+compactLabel(c.alt)+'」';
  if(!c.alt)return '删去「'+compactLabel(c.base)+'」';
  return compactLabel(c.base)+' → '+compactLabel(c.alt);
}
function statsFor(p){
  const delta=p.items.filter(changed);
  const review=p.items.filter(c=>c.issue||c.decision);
  return {delta,review,pending:review.filter(c=>!c.decision),doubt:review.filter(isDoubt),
    kept:p.items.filter(c=>!changed(c)&&c.steps?.length),
    add:delta.filter(c=>!c.base).length,del:delta.filter(c=>!c.alt).length};
}
function machineReason(c,p){
  if(machineSource(p)==='missing')return '没有匹配的历史记录，图面上的空缺不能当作已识读文字。';
  if(machineSource(p)==='draft')return '此页没有可对照的终稿。可根据图像自行录字。';
  if(c.steps?.length&&c.verdict)return c.verdict;
  if(changed(c)&&c.support==='卷内同形')return '本页其他相似字形与单字识读相互支持，机器改读为「'+c.alt+'」。该处没有追加复读记录。';
  if(changed(c)&&c.support==='单字与 S1 一致')return '单字读法与 S1 首选字相符，机器改读为「'+c.alt+'」。';
  if(machineSource(p)==='reference')return changed(c)?'底稿与导入的参校本在此处不同，请按原件取舍。':'底稿与导入的参校本在此处读法相同。';
  if(!changed(c)&&p.stop&&!p.hasChecks)return '底稿和校订稿相同。本页未追加复读，原因是'+p.stop+'。';
  if(!changed(c))return '底稿和校订稿在此处相同。没有单列的逐字复核记录。';
  if(mode==='parallel')return '此处来自底稿与文献校勘输出的逐字对齐。原始记录未提供该处独立的校勘理由。';
  if(c.glyphs?.length)return '机器终稿与底稿不同，外部字例可供对照。此处没有额外的两轮复读记录。';
  return '此处由底稿与机器终稿对齐得到，未记录更细的逐字依据。';
}
function statusCard(p,c){
  const s=statsFor(p),card=el('section','conclusion'),line=el('div','row');
  const readout=el('strong','',outcome(c,p));
  readout.id='machineOutcome';
  line.append(el('span','',sourceLabel(p)),readout);
  if(!['missing','draft'].includes(machineSource(p))){
    line.append(btn('全页 '+s.delta.length+' 处改动 ›',()=>openTab(2),'jumpLink'));
  }
  const manual=el('div','humanLine');
  manual.id='humanOutcome';
  manual.textContent='人工记录　'+(c.decision?manualLabel(c)+(c.decision.note?'　'+c.decision.note:''):c.issue?'待确认，可在下方采纳、保留或自录。':'此处没有人工批注。');
  if(hasReview())manual.append(document.createTextNode('　'),reviewJump());
  card.append(line,manual);
  panel.append(card);
}
function focusReview(i,destination){
  if(!Number.isInteger(i)||!page().items[i])return;
  focusAt(i,destination);
}
function openTab(n){
  tab=n;
  render();
}
function changeList(title,list,destination){
  if(!list.length)return;
  const p=page(),positions=new Map(p.items.map((c,i)=>[c,i]));
  const box=el('div','reviewList');
  panel.append(el('h3','sectionLabel',title+' · '+list.length));
  for(const c of list){
    const i=positions.get(c);
    const b=btn('',()=>focusReview(i,destination),'reviewLine'+(i===selected?' picked':''));
    const around=(start,end)=>p.items.slice(start,end).map(x=>x.base?compactLabel(x.base):'').join('');
    const context=el('span','reviewContext');
    context.append(around(Math.max(0,i-4),i),el('mark','',compactLabel(c.base)),around(i+1,i+5));
    b.append(el('small','',String(i+1)),context,el('strong','',outcome(c,p)));
    if(destination===3)b.append(el('small','decisionState',manualLabel(c)));
    box.append(b);
  }
  panel.append(box);
}
// These are local prompts for manual inspection. They do not modify a recorded prediction.
function textWarnings(p){
  if(machineSource(p)==='missing')return [];
  const messages=[],letters=[],locations=[];
  p.items.forEach((c,i)=>{for(const ch of c.alt){letters.push(ch);locations.push(i)}});
  const han=x=>x&&/\p{Script=Han}/u.test(x);
  const at=(i,t)=>messages.push({index:locations[i],message:t});
  const patterns=new Map();
  for(let i=0;i<letters.length;i++){
    const v=letters[i];
    if(['□','�','〓'].includes(v)&&letters[i-1]!==v)at(i,'缺字标记 · 请核对原图');
    if(!han(v))continue;
    if(letters[i+1]===v&&letters[i+2]===v&&letters[i-1]!==v)at(i,'连续重字 · 请核实是否重出');
    if(p.uncertainOrder)continue;
    if(i>=2&&i+2<letters.length&&[i-2,i-1,i+1,i+2].every(j=>han(letters[j]))){
      const key=letters.slice(i-2,i).join('')+'○'+letters.slice(i+1,i+3).join('');
      if(!patterns.has(key))patterns.set(key,new Map());
      const group=patterns.get(key);
      if(!group.has(v))group.set(v,[]);
      group.get(v).push(i);
    }
    if(i>0&&letters[i-1]==='□')continue;
    for(let w=4;w<=12&&i+2*w<=letters.length;w++){
      if(letters[i-1]===letters[i+w-1])continue;
      const phrase=letters.slice(i,i+w);
      if(new Set(phrase).size>=3&&phrase.every((ch,j)=>han(ch)&&ch===letters[i+j+w])){
        at(i+w,'相邻重文 · 「'+phrase.join('')+'」连续出现，请核对');break;
      }
    }
  }
  for(const [key,group] of patterns){
    if(group.size!==2)continue;
    const [[a,one],[b,many]]=[...group].sort((x,y)=>x[1].length-y[1].length);
    if(one.length===1&&many.length>=2)at(one[0],'同页用字差异 · 「'+key+'」中「'+a+'」一次，「'+b+'」'+many.length+' 次');
  }
  return messages;
}
function machinePanel(){
  const p=page(),s=statsFor(p);
  const head=el('div','row');
  head.append(el('h2','',machineSource(p)==='model'?'整页校订对照':sourceLabel(p)),btn('校本全文 ›',()=>{versionView='machine';openTab(4)},'jumpLink'));
  panel.append(head);
  if(p.stop)panel.append(el('p','','本页复读记录 · '+p.stop+'。'));
  if(machineSource(p)==='missing'||machineSource(p)==='draft'){
    panel.append(el('p','',machineReason(cell(),p)));
    if(machineSource(p)==='missing')return;
  }else{
    const counts=el('div','summaryStrip');
    for(const [label,value] of [['改读',s.delta.length-s.add-s.del],['补入',s.add],['删去',s.del],['复核后保留',s.kept.length]]){
      const block=el('div');block.append(el('strong','',String(value)),el('small','',label));counts.append(block);
    }
    panel.append(counts);
    panel.append(el('p','','按差异位置计数，连续增删可合为一处。点选记录查看原字和依据。'+(s.delta.length?'':'本页两稿文字完全相同。')));
    changeList('底稿与校订稿差异',s.delta,1);
    changeList('复核后保留',s.kept,1);
  }
  const flags=textWarnings(p);
  panel.append(el('h3','sectionLabel','全文复查提示 · '+flags.length));
  panel.append(el('p','',p.uncertainOrder?'读序有歧义，仅提示缺字标记和连续重字。':'扫描缺字标记、重字、连续重文与同页相同上下文的异读。提示需查原件，不会自动改写。'));
  for(const f of flags){
    panel.append(btn('第 '+(f.index+1)+' 位　'+f.message+' ›',()=>focusReview(f.index,0),'warningItem'));
  }
}
function expertPanel(){
  const p=page(),s=statsFor(p),c=cell();
  const header=el('div','row');
  header.append(el('h2','',p.reviewed?'本页已终审':'本页终审'),btn(hasReview()?'人工校本 GT ›':'人工校本 ›',()=>{if(hasReview())return reviewOpen();versionView='human';openTab(4)},'jumpLink'));
  panel.append(header);
  if(machineSource(p)==='missing'){panel.append(el('p','','此页只有图片，没有可供终审的识读稿。'));return}
  const summary=el('p','', '待确认 '+s.pending.length+' 处　·　已处理 '+(s.review.length-s.pending.length)+' 处　·　存疑 '+s.doubt.length+' 处');
  panel.append(summary);
  context(c);
  const line=el('div','note',sourceLabel(p)+'　'+outcome(c,p)+'　 /　人工　'+(c.decision?manualLabel(c):c.issue?'待确认':'未批注'));
  panel.append(line);
  const actions=el('div','row finish');
  if(s.pending.length){
    actions.append(btn('定位下一处待核',()=>nextReview(),'light'));
  }else{
    const finish=btn(p.reviewed?'重新开启终审':'确认本页终审',()=>{p.reviewed=!p.reviewed;render()},p.reviewed?'light':'green');
    finish.id='finishReview';
    actions.append(finish,el('small','',s.doubt.length?'保留 '+s.doubt.length+' 处存疑标记':'确认后可导出校本'));
  }
  actions.append(btn('查看字图与依据',()=>openTab(0),'jumpLink'));panel.append(actions);
  changeList('待确认',s.pending,3);
  changeList('存疑',s.doubt,3);
  changeList('已处理',s.review.filter(z=>z.decision&&!isDoubt(z)),3);
  if(!s.review.length)panel.append(el('p','','没有待确认的机器分歧。仍可在校本中选字复查。'));
}
// GT belongs only to the post-prediction reader. Never enter it into items, edits or exports.
const reviewNames={r:'错字',d:'漏字',i:'多字','=':'相符',g:'不计分',p:'不计分'};
const reviewColor={r:'#af3829',d:'#936313',i:'#6551a2','=':'#236659',p:'#697570'};
const reviewError=op=>op==='r'||op==='d'||op==='i';
let reviewPromise, reviewView=null, reviewTicket=0;
const hasReview=()=>book()?.archive?.kind==='cases'&&shelf.trusted&&(location.protocol==='https:'||location.protocol==='http:'||!!$('embeddedReview'));
const inReview=()=>tab===4&&versionView==='gt'&&hasReview();
let compareVersion='pred';
function reviewData(){
  if(!reviewPromise)reviewPromise=(async()=>{
    if($('embeddedReview'))return JSON.parse($('embeddedReview').textContent);
    const signal=new AbortController(),timer=setTimeout(()=>signal.abort(),20000);
    try{
      const response=await fetch('./review-22e5d72620.json',{credentials:'omit',redirect:'error',signal:signal.signal});
      check(response.ok);
      return await response.json();
    }finally{clearTimeout(timer)}
  })().catch(e=>{reviewPromise=null;throw e});
  return reviewPromise;
}
async function readFeedback(p,archive){
  const record=(await reviewData())[archive.group+'-'+pad(archive.number)];
  const result=record[archive.id.split('/')[0]];
  const input=new TextEncoder().encode(originalText(p)+'\0'+machineText(p));
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',input));
  const prefix=[...hash.slice(0,8)].map(n=>n.toString(16).padStart(2,'0')).join('');
  check(result.check===prefix&&typeof record.gt==='string');
  return {gt:record.gt,result,unordered:archive.group==='Oracle'};
}
function expandReview(p,feedback,part){
  const field=part==='pred'?'alt':'base',text=[],owners=[],gt=Array.from(feedback.gt);
  // Index by Unicode code point, then map back to the item that emitted it.
  p.items.forEach((item,i)=>{for(const letter of item[field]){owners.push(i);text.push(letter)}});
  const ops=feedback.result[part],list=[];
  let gi=0,pi=0;
  function put(op,fromGT,fromText){
    const g=fromGT?gi++:null,t=fromText?pi++:null;
    const item=t===null?null:owners[t];
    const box=item===null||feedback.unordered||Array.from(p.items[item][field]).length!==1?null:p.items[item].originalBox;
    list.push({op,g,t,item,box,truth:g==null?'':gt[g],read:t==null?'':text[t]});
  }
  if(feedback.unordered){
    check(Array.isArray(ops)&&ops.length===2&&/^[=dg]*$/.test(ops[0])&&/^[=ip]*$/.test(ops[1]));
    for(const op of ops[0])put(op,true,false);
    for(const op of ops[1])put(op,false,true);
  }else{
    check(typeof ops==='string'&&/^[=rdigp]*$/.test(ops));
    for(const op of ops)put(op,'=rdg'.includes(op),'=rip'.includes(op));
  }
  check(gi===gt.length&&pi===text.length);
  return list;
}
function reviewOpen(item=null){
  versionView='gt';reviewView=null;
  setBox(false);
  tab=4;render();
  if(reviewView)reviewView.target=item;
}
function reviewJump(){
  return btn('对照 GT ›',()=>{compareVersion='pred';reviewOpen(selected)},'jumpLink gtJump');
}
function reviewMove(step){
  const r=reviewView;
  if(!r?.errors?.length)return;
  const n=r.errors.length,at=r.errors.indexOf(r.current);
  selectReview(r.errors[at===-1?(step>0?0:n-1):(at+step+n)%n],true);
}
function reviewSelectAt(x,y){
  const r=reviewView;
  if(!r?.rows)return;
  const row=r.rows.find(z=>z.box&&x>=z.box[0]&&y>=z.box[1]&&x<=z.box[2]&&y<=z.box[3]);
  if(!row)return;
  if(!row.node)reviewFilter('all',row);
  else selectReview(row,true);
}
function drawReview(){
  ctx.setLineDash([]);
  const r=reviewView;
  if(!r?.rows)return;
  const outline=(row,current)=>{
    const [x,y,right,bottom]=row.box,color=reviewColor[row.op]||'#536861';
    ctx.lineWidth=(current?2.6:1.15)/scale;
    ctx.strokeStyle=color;ctx.fillStyle=color+(current?'40':'1a');
    ctx.fillRect(x,y,right-x,bottom-y);ctx.strokeRect(x,y,right-x,bottom-y);
  };
  for(const row of r.errors)if(row.box)outline(row,false);
  if(r.current?.box)outline(r.current,true);
}
function reviewLetter(ch){
  const cp=ch.codePointAt(0);
  return cp>=0x3cff0&&cp<0xe0000?'U+'+cp.toString(16).toUpperCase():ch;
}
function reviewDescription(row,unordered){
  if(row.op==='d')return '漏字　GT「'+row.truth+'」';
  if(row.op==='i')return '多字　'+reviewView.label+'「'+row.read+'」';
  if(unordered)return (row.op==='='?'按次数命中':'不计分')+'　「'+(row.read||row.truth)+'」';
  if(row.op==='g'||row.op==='p')return '不计分　「'+reviewLetter(row.truth||row.read)+'」';
  return reviewNames[row.op]+'　'+reviewView.label+'「'+row.read+'」　GT「'+row.truth+'」';
}
function selectReview(row,scroll){
  const r=reviewView;
  if(!r?.rows||!row)return;
  if(r.current?.node)r.current.node.classList.remove('picked');
  r.current=row;
  const card=$('reviewDetail'),line=el('div','gtFocusLine'),detail=el('small');
  row.node?.classList.add('picked');
  const at=r.errors.indexOf(row);
  line.append(el('strong',row.op,reviewDescription(row,r.unordered)));
  if(row.item!=null&&!r.unordered)line.append(btn('查看研读 ›',()=>focusAt(row.item,1),'jumpLink'));
  const offsets=[];
  if(row.g!=null)offsets.push('GT 第 '+(row.g+1)+' 字');
  if(row.t!=null)offsets.push(r.label+'第 '+(row.t+1)+' 字');
  detail.textContent=r.unordered?'按出现次数核对，不推断文字位置。':offsets.join(' · ')+(row.box?' · 已定位原图':' · 无对应字框');
  card.replaceChildren(line,detail);
  $('status').textContent=at>=0?'差异 '+(at+1)+' / '+r.errors.length:'共 '+r.errors.length+' 处差异';
  if(scroll&&row.node){
    const view=$('reviewGrid'),a=row.node.getBoundingClientRect(),b=view.getBoundingClientRect();
    if(a.top<b.top+2||a.bottom>b.bottom-2)view.scrollTop+=a.top-b.top-(b.height-a.height)/2;
  }
  if(row.box&&zoom>1&&page().img){
    const [x,y,right,bottom]=row.box;
    dx=(page().img.width-x-right)*scale/2;dy=(page().img.height-y-bottom)*scale/2;
  }
  draw();
}
function reviewFilter(filter='all',preferred=null){
  const r=reviewView,grid=$('reviewGrid');
  r.filter=filter;
  grid.replaceChildren();
  for(const b of $('reviewCounts').children)b.classList.toggle('active',b.dataset.filter===filter);
  for(const row of r.rows)row.node=null;
  const shown=r.rows.filter(row=>filter==='all'||(filter==='errors'?reviewError(row.op):row.op===filter));
  r.errors=shown.filter(row=>reviewError(row.op));
  const tile=row=>{
    const b=btn('',()=>selectReview(row,false),'gtCell '+row.op);
    b.title=reviewDescription(row,r.unordered);
    b.setAttribute('aria-label',b.title);
    if(r.unordered)b.append(el('span','',row.truth||row.read));
    else b.append(el('span','gtWord',row.truth||'·'),el('span','readWord',row.read||'·'));
    if(row.op==='g'||row.op==='p'){
      const value=row.truth||row.read;
      if(reviewLetter(value)!==value){
        const letter=b.querySelector(row.truth?'.gtWord':'.readWord')||b.firstChild;
        letter.textContent=reviewLetter(value);letter.classList.add('gtCode');
      }
    }
    row.node=b;
    return b;
  };
  if(r.unordered){
    for(const truth of [true,false]){
      const items=shown.filter(row=>(row.g!=null)===truth);
      if(!items.length)continue;
      const block=el('div','gtOracleText');
      block.append(...items.map(tile));
      grid.append(el('h3','',truth?'人工校本 · GT':r.label),block);
    }
  }else grid.append(...shown.map(tile));
  const current=preferred?.node?preferred:r.errors[0]||shown[0];
  $('next').disabled=!r.errors.length;
  $('gtPrev').disabled=!r.errors.length;
  if(current)selectReview(current,true);
}
function renderFeedback(r,data){
  r.unordered=data.unordered;
  r.rows=expandReview(page(),data,r.part);
  const count=code=>r.rows.filter(o=>o.op===code).length;
  const n=count('r')+count('d')+count('i');
  const bar=el('div','gtControls'),select=el('select');
  select.id='compareVersion';select.ariaLabel='与人工校本对照的版本';
  select.append(new Option('机器校订稿','pred'),new Option('底稿','draft'));
  select.value=r.part;
  select.onchange=()=>{compareVersion=select.value;reviewOpen(r.current?.item??null)};
  const title=el('div','gtCompareTitle');
  title.append(el('strong','','人工校本 GT'),el('span','','对照'),select);
  const raw=btn('GT 原文',()=>{
    const d=$('gtOriginal');d.querySelector('textarea').value=data.gt;d.showModal();
  },'jumpLink');
  raw.id='gtRaw';
  bar.append(title,raw);
  const counts=el('div','gtCounts');counts.id='reviewCounts';
  const filter=(code,name,num)=>{
    const b=btn(name+(num==null?'':' '+num),()=>reviewFilter(code),'gtFilter '+code);
    b.disabled=num===0;b.dataset.filter=code;counts.append(b);
  };
  filter('all','全文');filter('errors','差异',n);
  if(!r.unordered)filter('r','错字',count('r'));
  filter('d','漏字',count('d'));filter('i','多字',count('i'));
  const legend=el('div','gtLegend',r.unordered?'甲骨按字和出现次数核对，换序不算错。': '上行 GT　下行 '+r.label+'　· 表示空位');
  const detail=el('div','gtDetail');detail.id='reviewDetail';detail.setAttribute('aria-live','polite');
  const grid=el('div',r.unordered?'gtOracle':'gtPairs');grid.id='reviewGrid';
  r.host.replaceChildren(bar,counts,legend,detail,grid);
  if(!n)legend.prepend('本页无计分差异。');
  const info=el('small','gtNote','按评测规则转繁后核对，显示原字。'+(count('g')+count('p')?'灰字不计分。':'')+(r.unordered?'多字单列，不扣命中率。':''));
  r.host.append(info);
  const first=r.target!=null&&!r.unordered?r.rows.find(row=>row.item===r.target):null;
  reviewFilter('all',first);
  $('tip').textContent=r.rows.some(row=>row.box)?'点字框查看差异':'本页无可定位的字框';
}
function gtPanel(){
  const p=page(),archive=book().archive,part=compareVersion,ticket=++reviewTicket;
  const host=el('section','gtCompare');panel.append(host);
  const r=reviewView={part,host,label:part==='draft'?'底稿':'机器稿'};
  $('undo').hidden=true;$('gtPrev').hidden=false;$('gtPrev').disabled=true;
  $('next').textContent='下一错处 ›';$('next').disabled=true;$('status').textContent='读取 GT…';
  host.append(el('p','','正在核对人工校本…'));
  const stillOpen=()=>ticket===reviewTicket&&inReview()&&page()===p&&reviewView===r;
  readFeedback(p,archive).then(data=>{
    if(stillOpen())renderFeedback(r,data);
  }).catch(()=>{
    if(!stillOpen())return;
    $('status').textContent='未显示 GT';
    host.replaceChildren(el('p','','GT 暂时无法读取或与本页记录不符，已停止标注。'),btn('重新读取',()=>{reviewPromise=null;reviewOpen()},'light'));
  });
}

let versionView='machine';
function textTab(){
  const p=page(),s=statsFor(p),text=el('div','reading');
  const hasOutput=!['missing','draft'].includes(machineSource(p));
  const chosen=versionView==='gt'&&!hasReview()?'machine':hasOutput||versionView!=='machine'?versionView:'base';
  const tabs=el('div','versions');
  const variants=hasReview()?[['gt','人工校本 GT'],['base','底稿'],['machine','机器校订稿'],['human','我的校本']]:
    [['base','底稿'],['machine',p.source==='reference'?'参校本':'机器校订稿'],['human','人工校本']];
  for(const [key,name] of variants){
    if(key==='machine'&&!hasOutput)continue;
    tabs.append(btn(name,()=>{versionView=key;if(key==='gt')setBox(false);render()},chosen===key?'active':''));
  }
  panel.append(tabs);
  if(chosen==='gt')return gtPanel();
  if(machineSource(p)==='missing'){panel.append(el('p','','没有匹配的识读稿。'));return}
  const display=c=>chosen==='base'?c.base:chosen==='machine'?c.alt:c.decision?.text??c.base;
  p.items.forEach((c,i)=>{
    const cls=(i===selected?'current ':'')+'textbtn '+(chosen==='human'&&c.decision?'changed':c.issue?'pending':'');
    const b=btn(display(c)||'∅',()=>focusAt(i),cls);b.title=outcome(c,p);
    text.append(b);
  });
  const hint=chosen==='human'?(p.reviewed?'本页已终审。':'未确认的字位暂按底稿显示。')+'存疑 '+s.doubt.length+' 处。':chosen==='machine'?'展示已记录的读法，人工选择另存。':'保留初读文字。';
  panel.append(el('p','',hint+' 点击任意字返回核验，∅ 表示空位。'),text);
  const out=el('textarea');out.rows=4;out.readOnly=true;out.value=p.items.map(display).join('');out.ariaLabel='复制校本';out.onclick=()=>out.select();
  panel.append(el('p','','点选下框可复制全文。'),out);
  if(chosen==='human')for(const c of p.items)if(c.decision?.note)panel.append(el('p','',c.base+'　'+c.decision.note));
}
function decisionBar(){
  const host=$('reviewActions'),c=cell(),p=page();
  host.replaceChildren();host.hidden=tab===2||tab===4||tab===5||p.source==='missing';
  if(host.hidden)return;
  const actions=el('div','choices');
  const accept=btn(changed(c)?(c.alt?'采纳「'+compactLabel(c.alt)+'」':'采纳删除'):'确认原读',()=>decide(changed(c)?'采纳':'保留',c.alt),'green');
  accept.id='adopt';
  if(changed(c))actions.append(btn('保留底稿',()=>decide('保留',c.base),'light'));
  actions.append(btn('存疑 □',()=>decide('存疑','□'),'light'));
  const manual=el('div','manual'),input=el('input'),note=el('input');
  manual.hidden=true;
  const show=btn('自录 / 校记',()=>{manual.hidden=!manual.hidden;if(!manual.hidden)input.focus()},'light');
  show.id='showManual';
  actions.append(show,accept);
  input.id='customReading';input.placeholder='自录读法';input.maxLength=80;input.ariaLabel='自录文字';
  note.placeholder='校记（选填）';note.ariaLabel='校记';note.id='note';note.maxLength=500;note.value=c.decision?.note||'';
  manual.append(input,note,btn('记入',()=>decide(input.value.trim()?'自录':c.decision?.kind||'保留',input.value.trim()||(c.decision?.text??c.base)),'light'));
  host.append(actions,manual);
}
function nextReview(){
  const list=page().items;
  const order=[c=>c.issue&&!c.decision,c=>c.issue,()=>true];
  for(const test of order){
    for(let n=1;n<list.length;n++){
      const i=(selected+n)%list.length;
      if(test(list[i]))return focusReview(i,tab===3?3:tab===1?1:0);
    }
  }
  if(tab===3)render();
}
const glyphSummary={
  "AncientBook-01":[343,"已完成两轮复核",{"144":"单字与 S1 一致"}],
  "AncientBook-02":[486,"已完成两轮复核",{"118":"卷内同形"}],
  "AncientBook-03":[947,"已完成两轮复核",{"62":"卷内同形","150":"单字与 S1 一致","225":"卷内同形","494":"单字与 S1 一致","533":"单字与 S1 一致","622":"卷内同形","626":"单字与 S1 一致","649":"单字与 S1 一致"}],
  "AncientBook-04":[389,"没有符合条件的疑字",{}],
  "AncientBook-05":[876,"方向待核",{}],
  "AncientBook-06":[1042,"已完成两轮复核",{"90":"单字与 S1 一致","215":"卷内同形","360":"卷内同形","394":"卷内同形","403":"卷内同形","494":"卷内同形","661":"单字与 S1 一致","887":"卷内同形","923":"单字与 S1 一致","967":"单字与 S1 一致","1016":"卷内同形","1024":"卷内同形","1032":"卷内同形"}],
  "AncientBook-07":[355,"已完成两轮复核",{"213":"单字与 S1 一致","158":"单字与 S1 一致"}],
  "AncientBook-08":[335,"已完成两轮复核",{"220":"单字与 S1 一致","100":"单字与 S1 一致","105":"卷内同形"}],
  "AncientBook-09":[188,"已完成两轮复核",{"23":"卷内同形","148":"单字与 S1 一致"}],
  "AncientBook-10":[1060,"已完成两轮复核",{"627":"卷内同形","639":"卷内同形","733":"卷内同形","734":"单字与 S1 一致"}],
  "Calligraphy-01":[27,"没有符合条件的疑字",{}],
  "Calligraphy-02":[17,"没有符合条件的疑字",{}],
  "Calligraphy-03":[19,"没有符合条件的疑字",{}],
  "Calligraphy-04":[18,"没有符合条件的疑字",{}],
  "Calligraphy-05":[40,"没有符合条件的疑字",{}],
  "Calligraphy-06":[12,"没有符合条件的疑字",{}],
  "Calligraphy-07":[32,"没有符合条件的疑字",{}],
  "Calligraphy-08":[15,"方向待核",{}],
  "Calligraphy-09":[57,"没有符合条件的疑字",{}],
  "Calligraphy-10":[83,"已完成两轮复核",{}],
  "Inscription-01":[7,"没有符合条件的疑字",{}],
  "Inscription-02":[8,"没有符合条件的疑字",{}],
  "Inscription-03":[13,"没有符合条件的疑字",{}],
  "Inscription-04":[60,"已完成两轮复核",{"44":"单字与 S1 一致"}],
  "Inscription-05":[15,"方向待核",{}],
  "Inscription-06":[7,"没有符合条件的疑字",{}],
  "Inscription-07":[6,"没有符合条件的疑字",{}],
  "Inscription-08":[12,"方向待核",{}],
  "Inscription-09":[12,"方向待核",{}],
  "Inscription-10":[91,"没有符合条件的疑字",{}],
  "JianDu-01":[19,"方向待核",{}],
  "JianDu-02":[33,"方向待核",{}],
  "JianDu-03":[8,"方向待核",{}],
  "JianDu-04":[6,"方向待核",{}],
  "JianDu-05":[41,"首轮无须追加核验",{}],
  "JianDu-06":[1,"方向待核",{}],
  "JianDu-07":[16,"方向待核",{}],
  "JianDu-08":[24,"方向待核",{}],
  "JianDu-09":[8,"方向待核",{}],
  "JianDu-10":[5,"没有符合条件的疑字",{}],
  "Oracle-01":[10,"方向待核",{}],
  "Oracle-02":[1,"方向待核",{}],
  "Oracle-03":[6,"方向待核",{}],
  "Oracle-04":[22,"方向待核",{}],
  "Oracle-05":[2,"方向待核",{}],
  "Oracle-06":[9,"方向待核",{}],
  "Oracle-07":[2,"方向待核",{}],
  "Oracle-08":[1,"方向待核",{}],
  "Oracle-09":[5,"方向待核",{}],
  "Oracle-10":[9,"方向待核",{}],
  "Silk-01":[541,"方向待核",{}],
  "Silk-02":[448,"方向待核",{}],
  "Silk-03":[517,"方向待核",{}],
  "Silk-04":[484,"方向待核",{}],
  "Silk-05":[634,"方向待核",{}],
  "Silk-06":[113,"方向待核",{}],
  "Silk-07":[475,"方向待核",{}],
  "Silk-08":[295,"方向待核",{}],
  "Silk-09":[381,"方向待核",{}],
  "Silk-10":[562,"方向待核",{}],
  "BronzeInscription-01":[2,"方向待核",{}],
  "BronzeInscription-02":[4,"方向待核",{}],
  "BronzeInscription-03":[29,"方向待核",{}],
  "BronzeInscription-04":[6,"方向待核",{}],
  "BronzeInscription-05":[0,"方向待核",{}],
  "BronzeInscription-06":[1,"方向待核",{}],
  "BronzeInscription-07":[13,"方向待核",{}],
  "BronzeInscription-08":[104,"方向待核",{}],
  "BronzeInscription-09":[6,"方向待核",{}],
  "BronzeInscription-10":[2,"方向待核",{}]
};
// In image view a crop has its own index. Only aligned offsets can navigate to text.
let glyphRows=null,glyphIndex=-1,glyphError='',glyphVersion=0,glyphFile=null;
const isFixed=p=>p?.fixedEvidence===true;
function canBrowse(p){
  return isFixed(p)&&p.frameCount>0||!!p.glyphRows?.length||p.items.some(c=>c.box&&c.glyphs?.length);
}
function describeGlyph(c,p){
  if(c.glyphs?.length)return (isFixed(p)?'S1 字形库 · ':'字例候选 · ')+c.glyphs.join('　');
  if(isFixed(p)&&!p.frameCount)return '本页未检测到字框，没有可供 S1 检索的单字裁片。可点「框选」手动标出原字，再用本机字体比形。';
  if(isFixed(p))return 'S1 外部字形库已检索本页 '+p.frameCount+' 个字框，'+p.mapped+' 个已对齐。当前字位未对齐，可按图查看候选。';
  if(p.glyphRows?.length)return '本页有字形检索结果，当前字位没有对应的候选。';
  if(p.externalOff)return '这份识读记录关闭了外部字例。';
  if(book().demo)return '自拟演示卷使用模拟读法，未运行 S1 检索。';
  if(book()?.archive?.kind==='full')return '本页只回放历史转录，没有逐字检索明细。';
  return '当前材料未附此字的检索明细，无法判断原流程是否查询过字形库。';
}
function glyphLink(c,p,host=panel){
  if(!canBrowse(p))return;
  const link=btn(c.glyphs?.length?'查看该字的比形依据 ›':'按原图字框查看候选 ›',()=>browseGlyphs(),'jumpLink');
  link.id='glyphLink';host.append(link);
}
async function allGlyphs(){
  if(!glyphFile)glyphFile=(async()=>{
    const inline=$('embeddedGlyphs');
    if(inline)return JSON.parse(inline.textContent);
    const r=await fetch('./glyphs-d21d08f3dd.json',{credentials:'omit',redirect:'error'});
    check(r.ok);
    return r.json();
  })().catch(e=>{glyphFile=null;throw e});
  return glyphFile;
}
async function browseGlyphs(requestedFrame=0){
  const p=page(),a=book().archive,ticket=++glyphVersion;
  setBox(false);glyphRows=null;glyphIndex=-1;glyphError='';tab=5;render();
  try{
    let rows;
    if(isFixed(p)){
      const data=await allGlyphs();
      rows=data[a.group+'-'+pad(a.number)];
      check(Array.isArray(rows)&&rows.length===p.frameCount&&rows.length>0);
      for(const [pos,box,ch,hits] of rows){
        check(validBox(box)&&Array.isArray(hits)&&typeof ch==='string');
        if(pos!=null){
          const target=p.items[pos];
          check(Number.isInteger(pos)&&target&&target.glyphs?.length&&(!target.originalBox||target.originalBox.every((v,k)=>v===box[k])));
        }
      }
    }else{
      rows=p.glyphRows||p.items.map((x,i)=>[i,x.box,'',x.glyphs?.map(v=>[v,null,''])]).filter(r=>r[1]&&r[3]?.length);
    }
    if(ticket!==glyphVersion||tab!==5||p!==page())return;
    glyphRows=rows;glyphIndex=rows.findIndex(g=>g[0]===selected);
    if(Number.isInteger(requestedFrame)&&requestedFrame>=1&&requestedFrame<=rows.length)glyphIndex=requestedFrame-1;
  }catch{
    if(ticket!==glyphVersion||tab!==5||p!==page())return;
    glyphError='本页的字框明细暂时无法载入。已有的文字候选仍可在研读过程中查看。';
  }
  render();
}
function focusGlyph(i){
  if(!glyphRows?.length)return;
  glyphIndex=(i+glyphRows.length)%glyphRows.length;
  if(zoom>1&&page().img){
    const [x,y,r,b]=glyphRows[glyphIndex][1];
    dx=(page().img.width-x-r)*scale/2;dy=(page().img.height-y-b)*scale/2;
  }
  render();
}
function markGlyphs(){
  if(!glyphRows)return;
  for(let i=0;i<glyphRows.length;i++){
    const [pos,[x,y,r,b]]=glyphRows[i];
    ctx.strokeStyle=pos==null?'#a660287d':'#225b5075';
    ctx.lineWidth=.8/scale;ctx.strokeRect(x,y,r-x,b-y);
  }
  if(glyphIndex>=0){
    const [x,y,r,b]=glyphRows[glyphIndex][1];
    ctx.strokeStyle='#bc3218';ctx.lineWidth=2.5/scale;ctx.strokeRect(x,y,r-x,b-y);
    ctx.fillStyle='#b9412c2a';ctx.fillRect(x,y,r-x,b-y);
  }
}
function hitGlyph(x,y){
  let best=-1,area=Infinity;
  glyphRows?.forEach((row,i)=>{
    const [l,t,r,b]=row[1],size=(r-l)*(b-t);
    if(x>=l&&x<=r&&y>=t&&y<=b&&size<area){best=i;area=size}
  });
  if(best>=0)focusGlyph(best);
}
function glyphPanel(){
  const a=book().archive,p=page();
  const heading=el('div','row');
  heading.append(el('h2','',isFixed(p)?'S1 字形检索':'按图比形'),btn('返回研读过程',()=>openTab(1),'jumpLink'));
  panel.append(heading);
  if(glyphError){panel.append(el('p','',glyphError),btn('重试',browseGlyphs,'light'));return}
  if(!glyphRows){panel.append(el('p','','正在读取字形检索记录…'));return}
  const n=glyphRows.length,m=glyphRows.filter(v=>v[0]!=null).length;
  panel.append(el('p','glyphCounts',n+' 个字框有候选　·　'+m+' 个已对齐　·　'+(n-m)+' 个未对齐'));
  if(glyphIndex<0){
    panel.append(el('div','note','所选底稿字「'+compactLabel(cell().base)+'」尚未对应到可靠的原图位置。可点选图中任意字框单独比形。'),
      btn('浏览第一个字框',()=>focusGlyph(0),'green firstGlyph'));
  }else{
    const [pos,box,single,hits]=glyphRows[glyphIndex];
    const line=el('div','row glyphNav');
    line.append(btn('‹ 上一框',()=>focusGlyph(glyphIndex-1),'light'),el('strong','','图框 '+(glyphIndex+1)+' / '+n),btn('下一框 ›',()=>focusGlyph(glyphIndex+1),'light'));
    panel.append(line);
    const tiles=el('div','evidenceTiles');
    const original=el('div','glyphCard');
    if(p.img)original.append(crop(box,0));
    else original.append(el('div','glyphFont','∅'));
    original.append(el('small','',p.img?'原字裁片':'未附原图'),el('b','',single?'单字读作 '+single:'原件位置'));
    tiles.append(original);
    hits.slice(0,3).forEach(([letter,similarity,source],j)=>{
      const tile=el('div','glyphCard');
      const sourceName=Object.hasOwn(types,source)?'训练集 · '+types[source]:source;
      const font=el('div','glyphFont',letter);
      if(localServer&&isFixed(p)){
        const image=el('img');image.alt='字例 '+letter;
        image.onerror=()=>image.replaceWith(font);
        image.src='./glyph/'+a.group+'/'+a.number+'/'+glyphIndex+'/'+j+'.jpg';
        tile.append(image);
      }else tile.append(font);
      tile.append(el('small','',sourceName||'外部候选'),el('b','',similarity==null?letter:letter+' '+Number(similarity).toFixed(3)));
      tiles.append(tile);
    });
    panel.append(tiles);
    if(pos==null){
      panel.append(el('div','note unaligned','此框未与底稿对齐。字形候选仅供辨认，不会改写任何文字。'));
    }else{
      panel.append(btn('回到对应字位「'+compactLabel(p.items[pos].base)+'」 ›',()=>focusAt(pos,1),'jumpLink'));
    }
  }
  panel.append(el('p','muted','绿框已对齐，褐框未对齐。图框编号不代表读序或文字位置。'+(isFixed(p)?'相似度为余弦值，不代表识读正确率。'+(localServer?'本机优先显示字例原图，缺图时按字体显示。':'候选字按设备字体显示，未公开外部字库原图。'):'')));
}
function render(){
  caseControls();
  $('gtPrev').hidden=true;
  panel.closest('.work').classList.toggle('hasGT',!!inReview());
  if(!inReview())reviewView=null;
  $('modeNotice').hidden=!page().notice;$('modeNotice').textContent=page().notice||'';
  const b=book(),p=page();
  $('alone').classList.toggle('active',mode==='alone');$('parallel').classList.toggle('active',mode==='parallel');
  $('title').textContent=b.title;
  $('overline').textContent=(b.archive?(b.archive.kind==='cases'?'固定 70 页':'全量验证集'):b.demo?'自拟演示卷':'本地材料')+'　/　'+(p.carrier||'自录')+'　/　'+(mode==='alone'?'无参校本':'文献对读');
  $('pages').hidden=b.pages.length===1;
  $('pages').replaceChildren(...b.pages.map((p,i)=>new Option('第 '+(i+1)+' 页',i,false,i===pageIndex)));
  $('order').classList.toggle('active',order&&!inReview());$('marks').classList.toggle('active',marks&&!inReview());
  $('caption').textContent=(p.order||(b.archive?'历史回放':'手动核读'))+'　·　'+p.items.filter(c=>c.base).length+' 字';
  $('tip').textContent=inReview()?'GT 仅用于对照':order&&p.mappedOrder?'数字为已对齐的底稿字位':selecting?'拖动框选当前字':p.img?'拖动平移 · 滚轮缩放':'仅文字';
  const s=statsFor(p);
  $('status').textContent=tab===5?'比形只读 · 点击字框查看':p.reviewed?'本页已终审':p.source==='missing'?'无识读稿':s.review.length?'人工已核 '+(s.review.length-s.pending.length)+' / '+s.review.length+' 处':'暂无待核分歧';
  $('undo').disabled=!p.undo.length;
  $('undo').hidden=tab===5;
  $('next').textContent=tab===5?'下一框 →':tab===2?'专家终审 →':tab===3&&!s.pending.length?'人工校本 →':'下一处 →';
  $('next').disabled=tab===5&&!glyphRows?.length;
  $('glyphView').hidden=mode!=='alone'||!canBrowse(p);
  $('glyphView').classList.toggle('active',tab===5);
  $('glyphView').textContent=isFixed(p)?'S1 比形':'按图比形';
  if(tab===5)$('tip').textContent='点选字框 · 滚轮缩放';
  $('tabs').replaceChildren(...[mode==='alone'?'疑字核验':'异文校勘','研读过程','机器校订','专家终审',hasReview()?'人工校本':'校本'].map((name,j)=>btn(name,()=>j===4&&hasReview()?reviewOpen():openTab(j),j===tab?'active':'')));
  panel.replaceChildren();decisionBar();
  [examine,trace,machinePanel,expertPanel,textTab,glyphPanel][tab]();
  panel.scrollTop=0;
  draw();
}
function setBox(on){
  selecting=on;stage.classList.toggle('selecting',on);$('select').classList.toggle('active',on);
  $('tip').textContent=on?'在原件上框选「'+(cell().base||'空')+'」':'拖动平移 · 滚轮缩放';
}
function startPage(i=0){
  pageIndex=i;zoom=1;dx=dy=tab=0;order=false;drag=null;versionView='machine';
  const items=page().items,first=items.findIndex(c=>c.issue&&!c.decision);
  selected=first>=0?first:Math.max(0,items.findIndex(c=>c.glyphs?.length));
  setBox(false);render();
}
function magnify(k){
  const z=Math.min(6,Math.max(.7,zoom*k));dx*=z/zoom;dy*=z/zoom;zoom=z;draw();
}
$('alone').onclick=()=>switchView('alone');$('parallel').onclick=()=>switchView('parallel');
window.onhashchange=activate;
$('marks').onclick=()=>{marks=!marks;render()};
$('glyphView').onclick=()=>tab===5?openTab(1):browseGlyphs();
$('order').onclick=()=>{order=!order;render()};
$('plus').onclick=()=>magnify(1.22);$('minus').onclick=()=>magnify(1/1.22);
$('fit').onclick=()=>{zoom=1;dx=dy=0;draw()};
$('select').onclick=()=>setBox(!selecting);
stage.onwheel=e=>{if(!page().img||!e.deltaY)return;e.preventDefault();magnify(e.deltaY<0?1.1:1/1.1)};
function point(e){
  const r=stage.getBoundingClientRect();
  return [e.clientX-r.left,e.clientY-r.top];
}
function rect(a,b,x,y){return [Math.min(a,x),Math.min(b,y),Math.max(a,x),Math.max(b,y)]}
stage.onpointerdown=e=>{
  if(!page().img||drag||e.button!==0)return;
  stage.setPointerCapture(e.pointerId);
  const [a,b]=point(e);drag={a,b,dx,dy,id:e.pointerId};
};
stage.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const [x,y]=point(e);
  if(selecting){
    const [l,t,r,b]=rect(drag.a,drag.b,x,y);
    Object.assign($('box').style,{display:'block',left:l+'px',top:t+'px',width:r-l+'px',height:b-t+'px'});
  }else{
    dx=drag.dx+x-drag.a;dy=drag.dy+y-drag.b;layout();
  }
};
stage.onpointercancel=()=>{drag=null;$('box').style.display='none'};
stage.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const {a,b}=drag,[x,y]=point(e);drag=null;$('box').style.display='none';
  if(selecting){
    const {width:w,height:h}=page().img;
    const px=v=>Math.min(w,Math.max(0,(v-x0)/scale)),py=v=>Math.min(h,Math.max(0,(v-y0)/scale));
    const box=rect(px(a),py(b),px(x),py(y));
    if(box[2]-box[0]>=3&&box[3]-box[1]>=3){
      setBox(false);tab=0;saveChange({box,issue:true});
    }
  }else if(Math.hypot(x-a,y-b)<6){
    const u=(x-x0)/scale,v=(y-y0)/scale;
    if(inReview()){reviewSelectAt(u,v);return}
    if(tab===5){hitGlyph(u,v);return}
    const i=page().items.findIndex(({box})=>box&&u>=box[0]&&v>=box[1]&&u<=box[2]&&v<=box[3]);
    if(i>=0)focusAt(i);
  }
};
$('pages').onchange=e=>startPage(Number(e.target.value));
$('undo').onclick=()=>{
  const [i,old]=page().undo.pop();Object.assign(page().items[i],old);page().reviewed=false;focusAt(i,tab===5?0:tab);
};
$('gtPrev').onclick=()=>reviewMove(-1);
$('gtSelect').onclick=()=>{const t=$('gtOriginal').querySelector('textarea');t.focus();t.select()};
$('next').onclick=()=>{
  if(inReview())return reviewMove(1);
  if(tab===5)return focusGlyph(glyphIndex+1);
  if(tab===2)return openTab(3);
  if(tab===3&&!statsFor(page()).pending.length){if(hasReview())return reviewOpen();versionView='human';return openTab(4)}
  nextReview();
};
function canReplace(m){return !dirty(documents[m])||confirm('替换当前材料会清除本页的修改，请确认已导出校本。')}
$('sample').onclick=()=>{
  if(book()?.archive){leaveCase();history.replaceState(null,'','#'+mode);startPage();return}
  if(canReplace(mode)){documents[mode]=demo();startPage()}
};
$('help').onclick=()=>$('intro').showModal();
$('open').onclick=()=>{
  $('refLabel').hidden=mode==='alone';$('error').textContent='';
  $('importer').showModal();
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function exportRecord(){
  const b=book();
  return {format:'guanwen-browser-v1',title:b.title,mode,demo:b.demo===true,
    pages:b.pages.map(p=>({items:p.items,carrier:p.carrier,size:p.img?[p.img.width,p.img.height]:p.size,policy:p.policy,
      source:machineSource(p),reviewed:!!p.reviewed,pending:statsFor(p).pending.length,
      uncertainOrder:!!p.uncertainOrder,externalOff:!!p.externalOff,draft:originalText(p),
      machine:['model','demo'].includes(machineSource(p))?machineText(p):undefined,edited:edited(p)}))};
}
$('save').onclick=()=>{
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(exportRecord(),null,2)],{type:'application/json'}));
  a.download='观文-'+(book().archive?book().title+'-':'')+mode+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
};
function check(test,message='校本格式不符合要求，请检查文件。'){if(!test)throw Error(message)}
function validBox(b){
  return Array.isArray(b)&&b.length===4&&b.every(v=>Number.isFinite(v)&&v>=0&&v<=100000)&&b[2]>b[0]&&b[3]>b[1];
}
function readBrowser(p){
  check(Array.isArray(p.items)&&p.items.length>0&&p.items.length<=6000);
  const items=p.items.map(v=>{
    check(typeof v.base==='string'&&typeof v.alt==='string'&&v.base.length<=14000&&v.alt.length<=14000);
    const z=item(v.base,v.alt,validBox(v.box)?v.box:null);
    z.issue=z.issue||!!v.issue;
    if(typeof v.decision?.text==='string')z.decision={text:v.decision.text,kind:String(v.decision.kind),note:String(v.decision.note||'')};
    if(Array.isArray(v.steps))z.steps=v.steps.slice(0,2).filter(Array.isArray).map(t=>[String(t[0]),String(t[1])]);
    if(Array.isArray(v.glyphs))z.glyphs=v.glyphs.slice(0,4).map(String);
    z.verdict=String(v.verdict||'');
    z.single=String(v.single||'');
    z.support=String(v.support||'');
    return z;
  });
  const source=['model','demo','reference','draft','missing'].includes(p.source)?p.source:'reference';
  return {items,source,uncertainOrder:!!p.uncertainOrder,externalOff:!!p.externalOff,
    reviewed:!!p.reviewed&&items.every(c=>!c.issue||c.decision),
    size:p.size,carrier:String(p.carrier||''),policy:String(p.policy||'')};
}
function readVolume(a,p){
  const base=Array.from(p.text),alt=Array.from(p.iteration?.round2??p.plus??p.self??p.text);
  check(base.length>0&&base.length<=6000&&base.length===alt.length);
  const items=base.map((v,i)=>item(v,alt[i]));
  check(Number.isInteger(p.start)&&Number.isInteger(p.count)&&p.start>=0&&p.start+p.count<=a.cells.length);
  const glyphRows=[];
  for(let k=p.start;k<p.start+p.count;k++){
    const c=a.cells[k];
    const mapped=Number.isInteger(c.pos)&&base[c.pos]===c.base&&!!items[c.pos];
    if(validBox(c.box)&&Array.isArray(c.s1)&&c.s1.length){
      glyphRows.push([mapped?c.pos:null,c.box,String(c.read||''),c.s1.slice(0,3).map(g=>[String(g.char),Number(g.cos),String(g.source||'')])]);
    }
    if(!mapped)continue;
    const z=items[c.pos];
    if(validBox(c.box))z.box=c.box;
    z.single=String(c.read||'');
    if(c.s1?.length)z.glyphs=c.s1.slice(0,3).map(g=>String(g.char)+' '+Number(g.cos).toFixed(2));
    const choice=a.record?.choices?.[k];
    if(choice?.letter)z.decision={text:String(choice.letter),note:String(choice.memo||choice.note||''),kind:'导入'};
  }
  for(const v of p.iteration?.checks||[]){
    const z=items[v.position];
    if(!z||z.base!==v.base)continue;
    z.issue=true;
    z.steps=[1,2].filter(j=>v['observation'+j]).map(j=>[String(v['action'+j]),String(v['observation'+j].text||'□')]);
    z.verdict=String(v.verdict)+'。核验候选「'+v.candidate+'」，机器终稿「'+v.final+'」。';
  }
  return {items,glyphRows,externalOff:a.external===false,uncertainOrder:!!p.layout?.ambiguous,
    source:(p.iteration?.round2||p.plus||p.self)?'model':'draft',
    size:p.size,carrier:types[p.route]||'',policy:p.iteration?.transfer?' 已参考同载体前页的裁图统计。':''};
}
function decode(a,draft,ref){
  if(a?.format==='guanwen-browser-v1'){
    check(['alone','parallel'].includes(a.mode)&&a.pages?.length&&a.pages.length<=12);
    return {view:a.mode,title:String(a.title),demo:a.demo===true,pages:a.pages.map(readBrowser)};
  }
  if(a?.cells&&Array.isArray(a.pages)){
    check(a.pages.length&&a.pages.length<=12&&Array.isArray(a.cells));
    return {view:'alone',title:String(a.title||'孤本识读'),pages:a.pages.map(p=>readVolume(a,p))};
  }
  if(a){
    check(typeof a.spatial?.draft==='string'&&typeof a.spatial?.pred==='string');
    draft=a.spatial.draft;ref=a.spatial.pred;
  }
  const from=chars(draft),to=a||mode==='parallel'?chars(ref):[];
  check(from.length>0,'请填写底稿，或选择观文导出的 JSON。');
  check(from.length<=3000&&to.length<=3000,'一次可导入 3000 字，请分段处理。');
  let items=align(from,to);
  if(a&&Array.isArray(a.spatial.diff)&&a.notes?.votes){
    check(a.spatial.diff.length<=6000);
    const before=chars(draft.replace(/�/gu,'')),after=chars(ref.replace(/�/gu,''));
    const annotated=[];
    for(const [k,[op,l,h,u,v]] of a.spatial.diff.entries()){
      check([l,h,u,v].every(Number.isInteger)&&l>=0&&h>=l&&h<=before.length&&u>=0&&v>=u&&v<=after.length);
      check(annotated.length<=6000);
      const left=before.slice(l,h),right=after.slice(u,v);
      if(op==='equal'){annotated.push(...left.map(x=>item(x)));continue}
      const z=item(left.join(''),right.join('')),vote=a.notes.votes[k];
      if(vote)z.decision={text:vote==='录'?a.notes['edit'+k]||'□':vote==='疑'?'□':vote==='采'?z.alt:z.base,kind:'导入',note:''};
      annotated.push(z);
    }
    if(annotated.length)items=annotated;
  }
  return {view:a?'parallel':mode,title:a?'文献校勘记录':'未题名原件',pages:[{items,source:to.length?(a?'model':'reference'):'draft'}]};
}
async function loadMaterials(a,images,draft,ref){
  if(a?.format==='guanwen-collection-v1')return installPack(a);
  const result=decode(a,draft,ref);
  check(!images.length||images.length===result.pages.length,'请按顺序为每页选择一张对应原图，或不附图。');
  let pixels=0;
  for(const [i,p] of result.pages.entries()){
    p.undo=[];
    if(images.length){
      if(result.demo)throw Error('演示卷会自动生成原图，请只导入 JSON。');
      const f=images[i];
      check(/^image\/(png|jpeg|webp|bmp)$/.test(f.type)&&f.size<=20*1024*1024,'仅支持 20 MB 内的 PNG、JPEG、WebP 和 BMP。');
      const img=await createImageBitmap(f);
      pixels+=img.width*img.height;
      check(pixels<=40000000&&Math.max(img.width,img.height)<=12000,'原图合计请控制在 4000 万像素内，单边不超过 12000 像素。');
      check(!p.size||(p.size[0]===img.width&&p.size[1]===img.height),'第 '+(i+1)+' 张原图尺寸与记录不符。');
      p.img=img;
    }else if(result.demo){
      p.img=specimen().img;p.order='竖排右起';
    }
  }
  if(book()?.archive){leaveCase();history.replaceState(null,'','#'+mode);startPage()}
  if(!canReplace(result.view))return;
  documents[result.view]=result;
  if(mode!==result.view)location.hash=result.view;
  else startPage();
  $('importer').close();$('load').reset();
}
$('load').onsubmit=async e=>{
  e.preventDefault();const f=$('json').files[0];$('error').textContent='';
  try{
    check(!f||f.size<=32*1024*1024,'JSON 超过 32 MB，请按卷拆分。');
    const a=f?JSON.parse(await f.text()):null;
    await loadMaterials(a,[...$('images').files],$('draft').value,$('ref').value);
  }catch(err){$('error').textContent=err instanceof SyntaxError?'无法解析 JSON，请检查文件。':err.message}
};
// Case files are read as data. Imported strings and identifiers never become HTML or URLs.
const localServer=document.body.dataset.local==='yes'&&['127.0.0.1','localhost'].includes(location.hostname);
const carrierList=['AncientBook','Calligraphy','Inscription','JianDu','Oracle','Silk','BronzeInscription'];
const shelf={records:null,counts:null,key:null,sequence:0,edits:new Map(),normal:{},ready:false};
const currentMode=()=>location.hash.startsWith('#parallel')?'parallel':'alone';
const compactLabel=t=>Array.from(t||'∅').length>8?Array.from(t).slice(0,5).join('')+'…':t||'∅';
function announce(t){
  $('shelfNotice').hidden=!t;$('shelfNotice').textContent=t;
}
function validateRecord(p){
    check(typeof p.jpeg==='string'&&p.jpeg.startsWith('/9j/')&&p.jpeg.length<=8500000&&/^[A-Za-z0-9+/]+=*$/.test(p.jpeg));
    check(Array.isArray(p.size)&&p.size.length===2&&p.size.every(x=>Number.isInteger(x)&&x>0&&x<=3000));
    for(const name of ['alone','parallel']){
      const r=p[name];
      check(typeof r?.draft==='string'&&r.draft.length>0&&r.draft.length<=14000&&typeof r.pred==='string'&&r.pred.length<=14000);
    }
    check(Array.isArray(p.alone.boxes)&&Array.isArray(p.alone.checks)&&p.alone.checks.length<=24);
    check(Array.from(p.alone.pred).length===Array.from(p.alone.draft).length);
}
const sampleFolder='examples-070b1ef207';
const reviewed={"AncientBook":[1,2,3,6,7,8,9,10],"Calligraphy":[10],"Inscription":[4],"JianDu":[5],"Oracle":[],"Silk":[],"BronzeInscription":[]};
function hostedCases(){
  return Object.fromEntries(carrierList.map(group=>[group,Array.from({length:10},(_,i)=>({
    group,number:i+1,reviewed:reviewed[group].includes(i+1)
  }))]));
}
async function readCase(group,number){
  const groupRows=shelf.records[group];
  const row=groupRows[number-1];
  if(row.jpeg)return row;
  const path='./'+sampleFolder+'/'+group+'-'+pad(number)+'.json';
  // A page has both readings. Keep it in memory when changing tabs.
  if(!row.request){
    row.request=(async()=>{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),25000);
      let record;
      try{
        const request=await fetch(path,{credentials:'omit',redirect:'error',signal:controller.signal});
        check(request.ok);
        record=await request.json();
      }finally{clearTimeout(timer)}

      check(record.group===group&&record.number===number);
      validateRecord(record);
      groupRows[number-1]=record;
      return record;
    })().finally(()=>{delete row.request});
  }
  return row.request;
}
function parsePack(data){
  check(data?.format==='guanwen-collection-v1'&&Array.isArray(data.pages)&&data.pages.length===70,'请选择观文固定 70 页示例包。');
  const maps=Object.fromEntries(carrierList.map(k=>[k,[]]));
  for(const p of data.pages){
    check(carrierList.includes(p.group)&&Number.isInteger(p.number)&&p.number>=1&&p.number<=10&&!maps[p.group][p.number-1]);
    validateRecord(p);
    maps[p.group][p.number-1]=p;
  }
  return maps;
}
function archiveItems(r,view,kind){
  const a=Array.from(r.draft),b=Array.from(r.pred);
  if(!a.length)return [item('□')];
  if(kind==='cases'&&view==='alone'){
    const list=a.map((v,i)=>item(v,b[i]));
    for(const [n,box,read,glyphs] of r.boxes){
      if(!Number.isInteger(n)||!list[n]||!validBox(box))continue;
      const z=list[n];
      z.box=box;z.originalBox=box;z.single=String(read||'');
      if(Array.isArray(glyphs))z.glyphs=glyphs.slice(0,3).map(h=>String(h[0])+' '+Number(h[1]).toFixed(3));
      if(read&&read!=='□'&&read!==z.base)z.verdict='单字读作「'+read+'」。整页底稿为「'+z.base+'」，请对照原图。';
    }
    for(const [n,steps,guess,verdict] of r.checks){
      if(!Number.isInteger(n)||!list[n]||!Array.isArray(steps))continue;
      const z=list[n];z.issue=true;
      z.steps=steps.slice(0,2).map(t=>[String(t[0]),String(t[1])]);
      z.verdict=verdict+'。核验候选「'+guess+'」，机器终稿「'+z.alt+'」。';
    }
    return list;
  }
  if(!b.length||r.draft===r.pred)return a.map(v=>item(v));
  // Long repeated outputs are kept intact. Avoid an unbounded edit-distance matrix.
  if(a.length*b.length>5000000)return [item(r.draft,r.pred)];
  const result=align(a,b),list=[];
  for(const z of result){
    const prev=list.at(-1);
    if(prev&&z.issue&&prev.issue&&(!z.base&&!prev.base||!z.alt&&!prev.alt)){
      prev.base+=z.base;prev.alt+=z.alt;
    }else list.push(z);
  }
  return list;
}
function caseControls(){
  const active=book()?.archive;
  document.body.classList.remove('opening');
  $('library').hidden=!active;
  const detect=$('detectorLink');
  detect.hidden=active?.kind!=='cases'||!shelf.trusted;
  if(!detect.hidden)detect.href='./detections.html?v=9306ea2990#'+active.group+'-'+pad(active.number);
  $('caseSource').hidden=!shelf.records;
  $('caseSource').textContent=active?.kind==='cases'?'固定 70 页 ✓':'固定 70 页';
  $('browseFull').hidden=!localServer||!shelf.counts;
  $('packDownload').hidden=!localServer;
  $('browseFull').textContent=active?.kind==='full'?'全量资料 ✓':'全量资料';
  $('packOpen').hidden=!!shelf.records;
  $('sample').textContent=active?'自拟演示':'演示卷';
  if(!active)return;
  const {kind,group,number}=active;
  const n=kind==='full'?shelf.counts[group]:10;
  $('groups').replaceChildren(...carrierList.map(key=>btn(types[key],()=>navigate(kind,key,1),group===key?'active':'')));
  $('previousCase').disabled=number<=1;
  $('nextCase').disabled=number>=n;
  $('jump').value=number;$('jump').max=n;
  $('limit').textContent='/ '+n;
  $('numbers').replaceChildren();
  $('numbers').hidden=kind!=='cases';
  if(kind==='cases'){
    for(const row of shelf.records[group]){
      const has=row.reviewed??!!row.alone.checks.length;
      const b=btn(pad(row.number),()=>navigate(kind,group,row.number),(row.number===number?'selected ':'')+(has?'reviewed':''));
      b.title=types[group]+' '+pad(row.number)+(has?' · 有疑字复核':'');
      b.setAttribute('aria-label',b.title);
      $('numbers').append(b);
    }
  }
  $('legend').textContent=kind==='full'?'本机验证集 · 17,895 页 · 历史 V1 回放':'固定样本 · 70 页 · 朱点标记有疑字复核的页面';
}
function preserve(){
  const b=book();
  if(!b)return;
  if(!b.archive){shelf.normal[mode]=b;return}
  const p=b.pages[0];
  if(p.undo.length||p.reviewed)shelf.edits.set(b.archive.id,{...p,img:null});
  else shelf.edits.delete(b.archive.id);
}
function navigate(kind,group,number,view=mode){
  if(!carrierList.includes(group)||!['cases','full'].includes(kind))return;
  if(kind==='full'&&!localServer||kind==='cases'&&!shelf.records)return;
  const n=kind==='full'?shelf.counts[group]:10;
  if(!Number.isInteger(number)||number<1||number>n){announce('页码范围为 1 至 '+n);return}
  const route='#'+[view,kind,group,number].join('/');
  if(location.hash===route)loadCase(kind,group,number,view);
  else location.hash=route;
}
function source(kind){
  const group=book()?.archive?.group||'AncientBook';
  navigate(kind,group,kind==='cases'&&group==='AncientBook'?2:1);
}
function switchView(view){
  const c=book()?.archive;
  if(!book()&&shelf.records)navigate('cases','AncientBook',2,view);
  else if(c)navigate(c.kind,c.group,c.number,view);
  else location.hash=view;
}
async function localFile(path){
  check(localServer);
  const response=await fetch('./'+path,{cache:'no-store',credentials:'omit'});
  check(response.ok,'本机材料暂时无法读取。');
  return response;
}
async function loadCase(kind,group,number,view){
  const seq=++shelf.sequence;
  const id=[view,kind,group,number].join('/');
  try{
    const fixed=kind==='cases';
    check(carrierList.includes(group)&&Number.isInteger(number)&&number>0);
    check(fixed?shelf.records&&number<=10:kind==='full'&&localServer&&number<=shelf.counts[group]);
    const waiting=fixed&&!shelf.records[group][number-1].jpeg;
    const root='data/'+group+'/'+number+'/';
    $('deskArea').setAttribute('aria-busy','true');
    announce(waiting?'正在打开'+types[group]+'第 '+pad(number)+' 页…':fixed?'':'正在读取本机档案…');
    let image,r;
    if(fixed){
      const row=await readCase(group,number);
      if(seq!==shelf.sequence)return;
      const bytes=Uint8Array.from(atob(row.jpeg),v=>v.charCodeAt(0));
      image=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
      check(image.width===row.size[0]&&image.height===row.size[1]);
      r=row[view];
    }else{
      const [res,pic]=await Promise.all([localFile(root+view+'.json'),localFile(root+'image.jpg')]);
      r=await res.json();image=await createImageBitmap(await pic.blob());
    }
    if(seq!==shelf.sequence){image.close();return}
    const p=shelf.edits.get(id)||{items:archiveItems(r,view,kind),undo:[],carrier:types[group]};
    check(p.items.length>0);
    p.img=image;
    p.source=r.present||fixed&&r.pred?'model':r.draft?'draft':'missing';
    p.uncertainOrder=!!r.ambiguous;
    p.fixedEvidence=fixed&&view==='alone'&&!!shelf.trusted;
    if(p.fixedEvidence){
      const [total,stop,support]=glyphSummary[group+'-'+pad(number)];
      p.frameCount=total;p.mapped=r.boxes.length;p.stop=stop;p.hasChecks=r.checks.length>0;
      for(const [i,reason] of Object.entries(support))p.items[i].support=reason;
    }
    p.mappedOrder=fixed&&view==='alone'&&!r.ambiguous&&r.boxes.length>1;
    const route=carrierList.includes(r.route)?types[r.route]:'未取得';
    p.notice=view==='parallel'?'文献校勘 · 语义库含评测 GT，展示机器建议。':fixed?(p.fixedEvidence&&!p.frameCount?'孤本识读 · 未检测到字框，无法按框检索。':p.fixedEvidence?'孤本识读 · S1 字形库已检索 '+p.frameCount+' 框，已对齐 '+p.mapped+' 框。':'孤本识读 · 回放导入记录。'):'历史 V1 字形库组 · 未查语义库。';
    if(!fixed&&!r.present)p.notice=r.draft?'缺少该组终稿，暂时展示专家底稿。':'缺少匹配的专家记录，仅展示图片。□ 为占位符。';
    if(fixed&&view==='alone'&&r.ambiguous)p.notice+=' 读序待核。';
    p.detail='历史专家路由为'+route+'。'+(fixed&&view==='alone'?
      '候选读序为'+r.direction+(r.ambiguous?'，方向待核。':'。')+'已对齐 '+r.boxes.length+' 个字，追加复核 '+r.checks.length+' 处。':'此记录没有可直接对应底稿的字框，可手动定位。');
    p.policy=fixed&&view==='alone'?' 浏览器裁片用于看图，读法取自历史记录。':'';
    const keepGT=!!inReview();
    preserve();
    const prev=book();
    if(prev?.archive)prev.pages[0].img?.close();
    mode=view;
    documents[mode]={title:types[group]+' · 第 '+pad(number)+' 页',pages:[p],archive:{id,kind,group,number}};
    announce('');startPage();
    if(fixed&&view==='alone'&&r.checks.length){
      const at=p.items.findIndex(c=>c.steps?.length&&c.alt!==c.base&&!c.decision);
      if(at>=0)focusAt(at);
    }
    if(keepGT&&hasReview())reviewOpen();
    if(!shelf.opened){
      shelf.opened=true;
      const direct=new URLSearchParams(location.search).get('tab');
      if(direct==='trace')openTab(1);
      if(direct==='glyph'&&view==='alone'){
        if(canBrowse(p))browseGlyphs(Number(new URLSearchParams(location.search).get('box')));
        else openTab(1);
      }
      if(direct==='proof')openTab(2);
      if(direct==='gt'&&hasReview())reviewOpen();
    }
  }catch(err){
    if(seq===shelf.sequence){
      announce('未能加载这一页。');
      $('shelfNotice').append(btn('重试',()=>loadCase(kind,group,number,view),'light'));
      if(!book())$('shelfNotice').append(btn('查看自拟演示',()=>{announce('');location.hash='demo'}));
    }
  }finally{
    if(seq===shelf.sequence)$('deskArea').removeAttribute('aria-busy');
  }
}
function leaveCase(){
  ++shelf.sequence;preserve();
  if(book()?.archive)page().img?.close();
  $('deskArea').removeAttribute('aria-busy');
  for(const view of ['alone','parallel']){
    if(documents[view]?.archive)documents[view]=shelf.normal[view]||demo();
  }
  announce('');
}
function activate(){
  if(!shelf.ready)return;
  if(!book()&&shelf.records&&location.hash!=='#demo'&&!location.hash.includes('/')){
    history.replaceState(null,'','#'+currentMode()+'/cases/AncientBook/2');
  }
  const match=location.hash.match(/^#(alone|parallel)\/(cases|full)\/([A-Za-z]+)\/(\d+)$/);
  if(match&&(match[2]==='cases'?shelf.records:localServer)){
    loadCase(match[2],match[3],Number(match[4]),match[1]);return;
  }
  if(book()?.archive)leaveCase();
  else ++shelf.sequence;
  $('deskArea').removeAttribute('aria-busy');announce('');
  mode=currentMode();
  if(!book())documents[mode]=demo();
  startPage();
}
async function installPack(data){
  const next=parsePack(data);
  if(shelf.records&&shelf.edits.size&&!confirm('更换示例包将清除本次校记，请确认已保存。'))return;
  leaveCase();shelf.trusted=false;shelf.records=next;shelf.edits.clear();
  $('importer').close();$('load').reset();
  if(!location.hash.includes('/cases/'))source('cases');
  else activate();
}
async function initCollection(){
  $('packOpen').onclick=()=>$('packInput').click();
  $('packInput').onchange=async e=>{
    try{
      const f=e.target.files[0];if(!f)return;
      check(f.size<48*1024*1024);
      await installPack(JSON.parse(await f.text()));
    }catch{announce('请打开观文 70 页示例包 JSON。文件只在当前浏览器读取。')}
    finally{e.target.value=''}
  };
  $('caseSource').onclick=()=>source('cases');
  $('browseFull').onclick=()=>source('full');
  for(const [key,step] of [['previousCase',-1],['nextCase',1]]){
    $(key).onclick=()=>{const a=book().archive;navigate(a.kind,a.group,a.number+step)};
  }
  $('goTo').onsubmit=e=>{e.preventDefault();const a=book().archive;navigate(a.kind,a.group,Number($('jump').value))};
  const pack=$('embeddedCases');
  try{
    if(pack){
      shelf.trusted=!!$('embeddedGlyphs');shelf.records=parsePack(JSON.parse(pack.textContent));pack.remove();
    }else if(localServer){
      announce('正在打开本机示例库…');
      const [r,i]=await Promise.all([localFile('cases.json'),localFile('index.json')]);
      shelf.counts=await i.json();shelf.records=parsePack(await r.json());shelf.trusted=true;
    }else if(['http:','https:'].includes(location.protocol)){
      shelf.records=hostedCases();shelf.trusted=true;
    }
    announce('');
  }catch{announce('示例库读取失败，可重新导入本地示例包。')}
  shelf.ready=true;
  activate();
}

document.body.classList.add('opening');
initCollection();
new ResizeObserver(()=>{if(book())draw()}).observe(stage);
