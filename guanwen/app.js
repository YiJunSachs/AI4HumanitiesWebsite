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
const dirty=b=>b?.pages.some(p=>p.undo.length);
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
  return {title:'溪山讀書記',demo:true,pages:[{img,items,undo:[],carrier:'古籍',order:'竖排右起'}]};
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
  for(const key of ['select','fit','plus','minus','marks'])$(key).disabled=!img;
  $('order').disabled=!img||!(page().order||page().mappedOrder);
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
function focusAt(i){
  selected=i;tab=0;
  if(zoom>1&&cell().box&&page().img){
    const [x,y,r,b]=cell().box;
    dx=(page().img.width-x-r)*scale/2;dy=(page().img.height-y-b)*scale/2;
  }
  render();
}
function saveChange(patch){
  const c=cell();
  page().undo.push([selected,{decision:c.decision,box:c.box,issue:c.issue}]);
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
      manual.value=ch;manual.focus();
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
  issues.forEach(z=>pills.append(btn(compactLabel(z.base)+' → '+compactLabel(z.alt),()=>focusAt(page().items.indexOf(z)),z===c?'active':z.decision?'done':'')));
  if(issues.length)panel.append(pills);
  context(c);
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
      else addTile(j?'校本':'候选',j?(c.decision?.text??c.base):c.alt);
    }
  }else{
    addTile('底稿',c.base,0);addTile('参校读法',c.alt);addTile('校本',c.decision?.text??c.base);
  }
  panel.append(tiles);
  if(c.base.length>12||c.alt.length>12){
    const full=el('details','longVariant');
    full.append(el('summary','','展开完整异文'),el('p','','底稿　'+(c.base||'∅')),el('p','','候选　'+(c.alt||'∅')));
    panel.append(full);
  }
  const hint=c.decision?'已'+c.decision.kind+'　校本记作「'+(c.decision.text||'删')+'」':
    c.verdict||(mode==='parallel'?'参校本仅供对读，请依原件取舍。∅ 表示此处无字。':c.box?'对照原形与处理后的字图，读法不明时可暂存疑。':'可先选择底稿字，再用「框选」在原件上标出其位置。');
  panel.append(el('div','note',hint));
  if(c.glyphs?.length)panel.append(el('p','','外部字例　'+c.glyphs.join('　')));
  const actions=el('div','choices');
  actions.append(btn('保留底稿',()=>decide('保留',c.base),'light'),btn('存疑 □',()=>decide('存疑','□'),'light'));
  if(c.base!==c.alt)actions.append(btn(c.alt?'采纳「'+compactLabel(c.alt)+'」':'采纳删除',()=>decide('采纳',c.alt),'green'));
  panel.append(actions);
  const manual=el('div','manual'),input=el('input'),note=el('input');
  input.placeholder='自录';input.maxLength=16;input.ariaLabel='自录文字';
  note.placeholder='校记（选填）';note.ariaLabel='校记';note.id='note';note.maxLength=500;note.value=c.decision?.note||'';
  manual.append(input,note,btn('记入',()=>decide('自录',input.value.trim()||(c.decision?.text??c.base)),'light'));
  panel.append(manual);
  if(mode==="alone"&&page().img&&c.box)shapePanel(c,input);
}
function trace(){
  const c=cell(),steps=el('div');
  function entry(title,value){
    const e=el('div','trace');e.append(el('h3','',title),el('p','',value));steps.append(e);
  }
  entry('01　观形与读序',page().detail? page().detail :page().order?'示例为竖排右起。点击左上方「读序」可查看各列的阅读次序。':'仅显示已定位的字框。混排、甲骨和环铭请核对原图。');
  entry('02　初读', '所选位置底稿为「'+(c.base||'空')+'」。'+(book().demo?'这里使用自拟的演示稿。':book().archive?'内容来自历史机器底稿。':'内容来自本次导入。'));
  if(mode==='alone'){
    entry('03　比形',c.glyphs?.length?'字例候选及相似度　'+c.glyphs.join('　'):'没有导入外部字例。浏览器只对原件做局部图像处理。');
    entry('04　疑字复核',(c.steps?.map(([name,v])=>name+'　'+v).join('　/　')||'此字没有模型复读记录。')+' '+(c.verdict||'')+(page().policy||''));
  }else entry('03　对读','底稿「'+(c.base||'空')+'」　参校「'+(c.alt||'空')+'」。多出的字和缺字均可单独处理。');
  entry('校定',c.decision?c.decision.kind+'　'+c.decision.text+'　'+c.decision.note:'尚未校定，沿用底稿。');
  panel.append(steps);
}
function textTab(){
  const text=el('div','reading');
  page().items.forEach((c,i)=>{
    text.append(btn((c.decision?.text??c.base)||'∅',()=>focusAt(i),(i===selected?'current ':'')+'textbtn '+(c.decision?'changed':c.issue?'pending':'')));
  });
  panel.append(el('h2','','人工校本'),el('p','','点击文字返回对应位置。朱色待核，青色已处理。'),text);
  const out=el('textarea');out.rows=4;out.readOnly=true;out.value=edited(page());out.ariaLabel='复制校本';out.onclick=()=>out.select();
  panel.append(el('p','','点选下框可复制全文。'),out);
  for(const c of page().items)if(c.decision?.note)panel.append(el('p','',c.base+'　'+c.decision.note));
}
function render(){
  caseControls();
  $('modeNotice').hidden=!page().notice;$('modeNotice').textContent=page().notice||'';
  const b=book(),p=page(),issues=changes();
  $('alone').classList.toggle('active',mode==='alone');$('parallel').classList.toggle('active',mode==='parallel');
  $('title').textContent=b.title;
  $('overline').textContent=(b.archive?(b.archive.kind==='cases'?'固定 70 页':'全量验证集'):b.demo?'自拟演示卷':'本地材料')+'　/　'+(p.carrier||'自录')+'　/　'+(mode==='alone'?'无参校本':'文献对读');
  $('pages').hidden=b.pages.length===1;
  $('pages').replaceChildren(...b.pages.map((p,i)=>new Option('第 '+(i+1)+' 页',i,false,i===pageIndex)));
  $('order').classList.toggle('active',order);$('marks').classList.toggle('active',marks);
  $('caption').textContent=(p.order||(b.archive?'历史回放':'手动核读'))+'　·　'+p.items.filter(c=>c.base).length+' 字';
  $('tip').textContent=order&&p.mappedOrder?'数字为已对齐的底稿字位':selecting?'拖动框选当前字':p.img?'拖动平移 · 滚轮缩放':'仅文字';
  $('status').textContent='已核 '+issues.filter(c=>c.decision).length+' / '+issues.length+' 处';
  $('undo').disabled=!p.undo.length;
  $('tabs').replaceChildren(...[mode==='alone'?'疑字核验':'异文校勘','研读过程','校本'].map((name,j)=>btn(name,()=>{tab=j;render()},j===tab?'active':'')));
  panel.replaceChildren();[examine,trace,textTab][tab]();panel.scrollTop=0;
  draw();
}
function setBox(on){
  selecting=on;stage.classList.toggle('selecting',on);$('select').classList.toggle('active',on);
  $('tip').textContent=on?'在原件上框选「'+(cell().base||'空')+'」':'拖动平移 · 滚轮缩放';
}
function startPage(i=0){
  pageIndex=i;zoom=1;dx=dy=tab=0;order=false;drag=null;
  selected=Math.max(0,page().items.findIndex(c=>c.issue&&!c.decision));
  setBox(false);render();
}
function magnify(k){
  const z=Math.min(6,Math.max(.7,zoom*k));dx*=z/zoom;dy*=z/zoom;zoom=z;draw();
}
$('alone').onclick=()=>switchView('alone');$('parallel').onclick=()=>switchView('parallel');
window.onhashchange=activate;
$('marks').onclick=()=>{marks=!marks;render()};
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
    const i=page().items.findIndex(({box})=>box&&u>=box[0]&&v>=box[1]&&u<=box[2]&&v<=box[3]);
    if(i>=0)focusAt(i);
  }
};
$('pages').onchange=e=>startPage(Number(e.target.value));
$('undo').onclick=()=>{
  const [i,old]=page().undo.pop();Object.assign(page().items[i],old);focusAt(i);
};
$('next').onclick=()=>{
  const list=page().items;
  for(const test of [c=>c.issue&&!c.decision,c=>c.issue,()=>true]){
    for(let n=1;n<list.length;n++){
      const i=(selected+n)%list.length;
      if(test(list[i]))return focusAt(i);
    }
  }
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
    pages:b.pages.map(p=>({items:p.items,carrier:p.carrier,size:p.img?[p.img.width,p.img.height]:p.size,policy:p.policy,edited:edited(p)}))};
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
    return z;
  });
  return {items,size:p.size,carrier:String(p.carrier||''),policy:String(p.policy||'')};
}
function readVolume(a,p){
  const base=Array.from(p.text),alt=Array.from(p.iteration?.round2??p.plus??p.self??p.text);
  check(base.length>0&&base.length<=6000&&base.length===alt.length);
  const items=base.map((v,i)=>item(v,alt[i]));
  check(Number.isInteger(p.start)&&Number.isInteger(p.count)&&p.start>=0&&p.start+p.count<=a.cells.length);
  for(let k=p.start;k<p.start+p.count;k++){
    const c=a.cells[k];
    if(!Number.isInteger(c.pos)||base[c.pos]!==c.base||!items[c.pos])continue;
    const z=items[c.pos];
    if(validBox(c.box))z.box=c.box;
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
  return {items,size:p.size,carrier:types[p.route]||'',policy:p.iteration?.transfer?' 已参考同载体前页的裁图统计。':''};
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
  return {view:a?'parallel':mode,title:a?'文献校勘记录':'未题名原件',pages:[{items}]};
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
      z.box=box;
      if(Array.isArray(glyphs))z.glyphs=glyphs.slice(0,3).map(h=>String(h[0])+' '+Number(h[1]).toFixed(2));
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
  if(p.undo.length)shelf.edits.set(b.archive.id,{...p,img:null});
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
    p.mappedOrder=fixed&&view==='alone'&&!r.ambiguous&&r.boxes.length>1;
    const route=carrierList.includes(r.route)?types[r.route]:'未取得';
    p.notice=view==='parallel'?'文献校勘 · 语义库含评测 GT，展示机器建议。':fixed?'孤本识读 · 只用单页证据和外部单字字例。':'历史 V1 字形库组 · 未查语义库。';
    if(!fixed&&!r.present)p.notice=r.draft?'缺少该组终稿，暂时展示专家底稿。':'缺少匹配的专家记录，仅展示图片。□ 为占位符。';
    if(fixed&&view==='alone'&&r.ambiguous)p.notice+=' 读序待核。';
    p.detail='历史专家路由为'+route+'。'+(fixed&&view==='alone'?
      '候选读序为'+r.direction+(r.ambiguous?'，方向待核。':'。')+'定位 '+r.boxes.length+' 个字，追加复核 '+r.checks.length+' 处。':'此记录没有可直接对应底稿的字框，可手动定位。');
    p.policy=fixed&&view==='alone'?' 浏览器裁片用于看图，读法取自历史记录。':'';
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
  leaveCase();shelf.records=next;shelf.edits.clear();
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
      shelf.records=parsePack(JSON.parse(pack.textContent));pack.remove();
    }else if(localServer){
      announce('正在打开本机示例库…');
      const [r,i]=await Promise.all([localFile('cases.json'),localFile('index.json')]);
      shelf.counts=await i.json();shelf.records=parsePack(await r.json());
    }else if(['http:','https:'].includes(location.protocol)){
      shelf.records=hostedCases();
    }
    announce('');
  }catch{announce('示例库读取失败，可重新导入本地示例包。')}
  shelf.ready=true;
  activate();
}

document.body.classList.add('opening');
initCollection();
new ResizeObserver(()=>{if(book())draw()}).observe(stage);
