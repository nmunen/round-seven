const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const events = {};
let url, stored, sent;
const Pebble = {
  addEventListener(name,fn){events[name]=fn;},
  openURL(value){url=value;},
  sendAppMessage(message,ok){sent=JSON.parse(JSON.stringify(message));ok();}
};
const localStorage = {getItem(){return stored;},setItem(k,v){stored=v;}};
const source = process.argv[2] === '0' ? 0 : process.argv[2] || require.resolve('../src/pkjs/index.js');
vm.runInNewContext(fs.readFileSync(source,'utf8'),{Pebble,localStorage});
events.ready();
assert.equal(sent,undefined);
function open(language='ja-JP') {
  events.showConfiguration();
  const html=decodeURIComponent(url.slice(url.indexOf(',')+1));
  const elements={};
  for(const [,id] of html.matchAll(/ id="(\w+)"/g)){
    assert.ok(html.includes('id="'+id+'"'));
    elements[id]={value:'0',checked:false,getContext:()=>({fillRect(){}})};
    const selected=html.split('id="'+id+'">')[1]?.split('</select>')[0].match(/value="(\d+)" data-ja="[^"]+" selected/);
    if (selected) elements[id].value=selected[1];
  }
  const location={search:''};
  const labels=Array.from(html.matchAll(/data-ja="([^"]+)"[^>]*>([^<]*)</g),m=>{
    const attrs={'data-ja':m[1]};
    return {textContent:m[2],hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v};
  });
  const pixels=new Uint8ClampedArray(80*18*4);
  pixels[3]=255; pixels[1439*4+3]=255;
  class FileReader {readAsDataURL(){this.onload();}}
  class Image {set src(value){this.width=80;this.height=18;this.onload();}}
  const document={createElement:()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:pixels})})}),documentElement:{},querySelectorAll:()=>labels,getElementById:id=>elements[id]};
  vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],
    {location,document,Image,FileReader,navigator:{language}});
  return {html,elements,document,labels:()=>labels.map(l=>l.textContent),submit(){
    elements.settings.onsubmit({preventDefault(){}});
    assert.ok(location.href.startsWith('pebblejs://close#'));
    events.webviewclosed({response:location.href.split('#')[1]});
  }};
}
for (const locale of ['ja-JP','ja','en-US','fr-FR','']) {
  const ui=open(locale),ja=locale.startsWith('ja');
  assert.equal(ui.document.documentElement.lang,ja?'ja':'en');
  assert.ok(ui.labels().includes(ja?'カスタムロゴ':'Custom logo'));
  assert.ok(ui.labels().includes(ja?'リングを表示':'Show ring'));
  assert.match(ui.html,/type="checkbox" id="rim" checked/);
  assert.doesNotMatch(ui.html,/Minute marks|Four arcs|4分割リング|目盛り/);
  assert.ok(ui.labels().includes(ja?'時計に保存':'Save to watch'));
  assert.ok(ui.labels().includes(ja?'モノクロ':'Monochrome'));
  ui.elements.title.value='MY-ROUND';
  const original=ui.labels();
  ui.elements.lang.onclick();
  assert.ok(ui.labels().includes(ja?'Restore defaults':'初期値に戻す'));
  assert.equal(ui.elements.title.value,'MY-ROUND');
  ui.elements.lang.onclick();
  assert.deepEqual(ui.labels(),original);
}
for (const language of ['ja-JP','en-US']) {
const page=open(language);
assert.match(page.html,/モノクロ/);
assert.doesNotMatch(page.html,/オレンジ/);
assert.match(page.html,/value="Pebble"/);
const options=page.html.split('id="base">')[1].split('</select>')[0];
assert.match(options,/value="0" data-ja="ブラック" selected>Black/);
assert.match(options,/value="4" data-ja="ホワイト">White/);
assert.equal(page.html.split('id="accent">')[1].split('</select>')[0].match(/<option/g).length,7);
for(const Rim of [0,1]) for(const Base of [0,4]) for(const Accent of [0,1,2,4,5,6,7]) for(let ShowSteps=0;ShowSteps<2;ShowSteps++){
  const Title=ShowSteps?'X&<"#%':'';
  page.elements.title.value=Title;
  page.elements.rim.checked=!!Rim;
  page.elements.steps.checked=!!ShowSteps;
  page.elements.base.value=String(Base);
  page.elements.accent.value=String(Accent);
  page.submit();
  assert.deepEqual(sent,{Title,Base,Accent,ShowSteps,Rim});
}
assert.ok(open().html.includes('X&amp;&lt;&quot;#%'));
const saved=stored;
for (const response of ['', 'CANCELLED', '%zz', JSON.stringify({Title:'12345678901',Base:0,Accent:0,ShowSteps:1})]) {
  events.webviewclosed({response});
  assert.equal(stored,saved);
}
sent=null;
events.ready();
assert.deepEqual(sent,JSON.parse(saved));
page.elements.reset.onclick();
page.submit();
assert.deepEqual(sent,{Title:'Pebble',Base:0,Accent:0,ShowSteps:1,Rim:1});
}
for(let Base=0;Base<6;Base++) for(const Accent of [3,7]) {
  const old={Title:'CUSTOM',Base,Accent,ShowSteps:0};
  stored=JSON.stringify(old);
  events.ready();
  assert.deepEqual(sent,{...old,Rim:1,Base:Base>=4?4:0,Accent:Accent===3?0:Accent});
  assert.deepEqual(JSON.parse(stored),sent);
}
stored=JSON.stringify({Title:'TEST',Base:4,Accent:2,ShowSteps:1,Rim:3});
events.ready();
assert.equal(sent.Rim,1);
for (const Rim of [0,1,2,3]) for (const Bar of [0,1]) {
  const expected={Title:'TEST',Base:4,Accent:2,ShowSteps:1,Rim:Number(Rim!==0)};
  stored=JSON.stringify({...expected,Rim,Bar});
  events.ready();
  assert.deepEqual(sent,expected);
  assert.deepEqual(JSON.parse(stored),expected);
  const html=open().html;
  assert.doesNotMatch(html,/id="bar"/);
  assert.equal(html.includes('id="rim" checked'), Rim!==0);
}
console.log('5 locales, 56 combinations per language, 12 migrations, escape, cancel, validation, restore and reset passed');
const logoPage=open(), controls=logoPage.elements;
Object.assign(controls.title,{value:'KEEP'});
controls.mode.value='1'; controls.mode.onchange();
assert.equal(controls.save.disabled,true);
controls.file.files=[{type:'image/jpeg',size:5242881}];
controls.file.onchange();
assert.equal(controls.error.hidden,false);
controls.file.files=[{type:'image/png',size:200}];
controls.file.onchange();
assert.equal(controls.save.disabled,false);
controls.tint.value='1';
logoPage.submit();
const bits='01'+'00'.repeat(178)+'80';
assert.equal(sent.Logo,'11'+bits);
const snapshot=stored;
for (const Logo of ['10','11'+'0'.repeat(360),'10zz','14'+bits,'41'+bits,{}]) {
  events.webviewclosed({response:JSON.stringify({...sent,Logo})});
  assert.equal(stored,snapshot);
}
const again=open();
assert.equal(again.elements.mode.value,'1');
assert.equal(again.elements.tint.value,'1');
again.elements.title.value='KEEP';
again.elements.mode.value='2';again.submit();
assert.equal(sent.Logo,'21'+bits);
again.elements.remove.onclick();again.submit();
assert.equal(sent.Logo,undefined);
assert.equal(sent.Title,'KEEP');
console.log('Logo packing, validation, restore, hide and delete passed');
