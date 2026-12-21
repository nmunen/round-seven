'use strict';
const $ = selector => document.querySelector(selector);
const dialog = $('dialog');
const face = $('canvas.dial');
const ctx = face.getContext('2d');
ctx.scale(3,3);
const accents = ['#9ee594','#84f5f1','#59adff','#a58ce8','#ef79ad','#ef5967','#fff'];
const dark = ['#478d41','#036261','#00578a','#50239a','#a30055','#b00','#101110'];
const backdrop = ['#c7e8ba','#bceaea','#c2dcf3','#d9d0f2','#f2cfde','#f1c4be','#dadcd8'];
const masks = [63,6,91,79,102,109,125,7,127,111];
const pad = n => String(n).padStart(2,'0');
let selected=0, logo=null, revision=0;
function box(color,x,y,w,h,r=0) {
  ctx.fillStyle=color;
  if(!r) return ctx.fillRect(x,y,w,h);
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,r);
  ctx.fill();
}
function digit(n,x,y,large,ink) {
  const w=large?30:10, h=large?33:10, thick=large?10:3;
  for(let k=0;k<7;k++) {
    if(!(masks[n] & 1<<k)) continue;
    const horizontal=k===0 || k===3 || k===6;
    const left=x+(large && n===1?15:k===1||k===2?w:0);
    const top=y+(k===3?2*h:k===2||k===4||k===6?h:0);
    for(let j=0;j<thick;j++){
      const cut=large?7+Math.floor(Math.abs(2*j-9)/2):2;
      if(horizontal) box(ink,left+cut,top+j,w+thick-2*cut,1);
      else box(ink,left+j,top+cut,1,h+thick-2*cut);
    }
  }
}
function label(text,x,y,size,color,width) {
  ctx.font='800 '+size+'px Manrope, sans-serif';
  ctx.fillStyle=color;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(text,x,y,width);
}
function draw(){
  const now=new Date(), white=$('#white').checked;
  const ink=white?'#101010':'#fff', accent=(white?dark:accents)[selected];
  box(white?'#fff':'#020303',0,0,260,260);
  if($('#rim').checked){
    ctx.strokeStyle=accent;ctx.lineWidth=7;ctx.beginPath();ctx.arc(130,130,124.5,0,2*Math.PI);ctx.stroke();
  }
  const mode=$('#mode').value;
  $('#label').hidden=mode!=='text';$('#upload').hidden=mode!=='logo';
  if(mode==='text')label($('#label').value.trim(),130,27,14,ink,89);
  if(mode==='logo' && logo){
    const inv=$('#invert').checked,threshold=Number($('#threshold').value);
    for(let i=0;i<1440;i++){
      const p=i*4,gray=(299*logo[p]+587*logo[p+1]+114*logo[p+2])/1000;
      if(logo[p+3]>=80 && (inv?gray>=threshold:gray<threshold))box(accent,90+i%80,18+Math.floor(i/80),1,1);
    }
  }
  box(accent,66,46,55,27,7);
  label(['SUN','MON','TUE','WED','THU','FRI','SAT'][now.getDay()],93.5,60,16,white?'white':'black',44);
  const day=pad(now.getMonth()+1)+pad(now.getDate());
  [131,147,174,190].forEach((x,i)=>digit(day[i],x,48,false,ink));
  for(let i=0;i<23;i++)box(ink,169-Math.floor(i*7/23),48+i,2,1);
  const time=pad(now.getHours())+pad(now.getMinutes());
  [29,76,144,191].forEach((x,i)=>digit(time[i],x,92,true,ink));
  for(const y of [116,144])box(accent,124,y-6,12,12,6);
  const steps=$('#steps').checked;
  for(let i=0;i<10;i++)box(i<8?accent:white?'#ccc':'#414543',51+i*16,steps?183:196,14,6,1);
  if(steps){
    box(accent,77,211,8,11,4);box(accent,79,224,6,5,2);
    box(accent,89,205,8,11,4);box(accent,89,218,6,5,2);
    Array.from('18642').forEach((n,i)=>digit(n,105+i*16,205,false,ink));
  }
  $('.sample').getContext('2d').drawImage(face,0,0);
}
function choose(i){
  selected=i;
  document.documentElement.style.setProperty('--halo',backdrop[i]);
  document.querySelectorAll('[data-color]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.color===i)));
  draw();
}
function sampleLogo(){
  logo=null;
  const img=new Image();
  const id=++revision;
  img.onload=()=>{if(id===revision)decode(img)};
  img.src=new URL('wing.png',$('img.dial').src);
}
function decode(img){
  const c=document.createElement('canvas');c.width=80;c.height=18;
  const g=c.getContext('2d'),scale=Math.min(80/img.width,18/img.height);
  const w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));
  g.imageSmoothingQuality='high';
  g.drawImage(img,Math.floor((80-w)/2),Math.floor((18-h)/2),w,h);
  logo=g.getImageData(0,0,80,18).data;
  $('#threshold').value=150;
  $('#invert').checked=!logo.some((alpha,i)=>i%4===3 && alpha>=80 && logo[i-1]+logo[i-2]+logo[i-3]<450);
  draw();
}
$('#file').onchange=async e=>{
  const f=e.target.files[0];
  if(!f)return;
  const id=++revision;
  $('#warn').textContent='';
  try{
    if(f.size>5242880 || !['image/png','image/jpeg'].includes(f.type))throw Error();
    const img=await createImageBitmap(f);
    if(id===revision)decode(img);
    img.close();
  }catch{
    if(id!==revision)return;
    e.target.value='';
    $('#warn').textContent=document.documentElement.lang==='ja'?'5MB以内のPNGまたはJPEGを選んでください。':'Choose a valid PNG or JPEG up to 5 MB.';
  }
};
$('#label').addEventListener('input',e=>{e.target.value=e.target.value.replace(/[^ -~]/g,'').slice(0,10)});
$('form').addEventListener('input',draw);
$('form').onreset=()=>setTimeout(()=>{sampleLogo();$('#warn').textContent='';choose(0)},0);
$('.custom').onclick=()=>dialog.showModal();
document.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>choose(+b.dataset.color));
draw();
document.documentElement.classList.add('ready');
document.fonts.ready.then(draw);
sampleLogo();
setInterval(draw,15000);
document.addEventListener('visibilitychange',draw);
