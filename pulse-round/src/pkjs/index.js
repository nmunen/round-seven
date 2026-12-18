var key = 'pulse.round.v1';
var defaults = {Title:'Pebble', Base:0, Accent:0, ShowSteps:1, Rim:1};
// Preserve the original IDs for black and white.
var bases = {0:['Black','ブラック'], 4:['White','ホワイト']};
var accents = {0:['Lime','ライム'],1:['Cyan','シアン'],2:['Blue','ブルー'],
  4:['Red','レッド'],5:['Pink','ピンク'],6:['Purple','パープル'],7:['Monochrome','モノクロ']};

function valid(s) {
  return s && typeof s.Title === 'string' && /^[ -~]{0,10}$/.test(s.Title) &&
    typeof s.Base === 'number' && !!bases[s.Base] &&
    typeof s.Accent === 'number' && !!accents[s.Accent] &&
    (s.Rim === 0 || s.Rim === 1) &&
    (s.ShowSteps === 0 || s.ShowSteps === 1);
}
function load() {
  try {
    var s = JSON.parse(localStorage.getItem(key));
    if (s && (s.Bar !== undefined || [undefined,2,3].indexOf(s.Rim) !== -1 || [1,2,3,5].indexOf(s.Base) !== -1 || s.Accent === 3)) {
      if ([1,2,3,5].indexOf(s.Base) !== -1) s.Base = s.Base === 5 ? 4 : 0;
      delete s.Bar;
      if ([undefined,2,3].indexOf(s.Rim) !== -1) s.Rim = defaults.Rim;
      if (s.Accent === 3) s.Accent = defaults.Accent;
      if (valid(s)) localStorage.setItem(key,JSON.stringify(s));
    }
    if (valid(s)) return s;
  } catch (e) {}
  return defaults;
}
function text(en, ja) {
  return '<span data-ja="'+ja+'">'+en+'</span>';
}
function select(id, name, items, selected) {
  return '<label>'+name+'<select id="'+id+'">'+Object.keys(items).map(function(i) {
    return '<option value="'+i+'" data-ja="'+items[i][1]+'"'+(+i===selected?' selected':'')+'>'+items[i][0]+'</option>';
  }).join('')+'</select></label>';
}
function page(s) {
  var title = s.Title.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return '<!doctype html><html lang="en"><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>Round Seven</title><style>'+
    '*{box-sizing:border-box}body{margin:24px auto;padding:0 20px;max-width:460px;background:#141619;color:white;font:16px system-ui,sans-serif}'+
    'h1{font-size:25px;color:#cfec96}label{display:block;margin:20px 0 5px}small{color:#b5b9be}'+
    'input,select,button{font:inherit;border:1px solid #46494e;background:#24272b;color:white;border-radius:10px;padding:12px;width:100%;margin-top:7px}'+
    'input[type=checkbox]{width:22px;height:22px;vertical-align:middle;accent-color:#aaff00;margin:0 8px 0 0}'+
    'button{margin-top:18px}button[type=submit]{background:#cbe995;color:#141619;font-weight:bold}</style>'+
    '<button type="button" id="lang" style="float:right;width:auto;margin:0;padding:6px 12px">日本語</button>'+
    '<h1>Round Seven</h1><form id="settings">'+
    '<label>'+text('Top label','上部の文字')+'<input id="title" maxlength="10" pattern="[ -~]{0,10}" autocapitalize="off" autocomplete="off" value="'+title+'"></label>'+
    '<small>'+text('Up to 10 ASCII characters. Leave blank to hide.','半角英数字・記号で10文字まで。空欄で非表示。')+'</small>'+
    select('base',text('Background','背景色'),bases,s.Base)+select('accent',text('Accent color','アクセントカラー'),accents,s.Accent)+
    '<small>'+text('Text and accent colors are darker on white.','白背景では、文字と差し色が濃くなります。')+'</small>'+
    '<label><input type="checkbox" id="rim"'+(s.Rim?' checked':'')+'>'+text('Show ring','リングを表示')+'</label>'+
    '<label><input type="checkbox" id="steps"'+(s.ShowSteps?' checked':'')+'>'+text('Show step count and footprints','歩数と足あとを表示')+'</label>'+
    '<button type="submit">'+text('Save to watch','時計に保存')+'</button><button type="button" id="reset">'+text('Restore defaults','初期値に戻す')+'</button></form>'+
    '<script>function get(id){return document.getElementById(id)}'+
    'var labels=document.querySelectorAll("[data-ja]");'+
    'function language(ja){document.documentElement.lang=ja?"ja":"en";get("lang").textContent=ja?"English":"日本語";'+
    'for(var i=0;i<labels.length;i++){var el=labels[i];if(!el.hasAttribute("data-en"))el.setAttribute("data-en",el.textContent);el.textContent=el.getAttribute(ja?"data-ja":"data-en");}}'+
    'language(/^ja([-_]|$)/i.test(navigator.language||""));'+
    'get("lang").onclick=function(){language(document.documentElement.lang!=="ja")};'+
    'get("reset").onclick=function(){get("title").value="Pebble";get("base").value=get("accent").value=0;get("rim").checked=true;get("steps").checked=true};'+
    'get("settings").onsubmit=function(e){e.preventDefault();var v={Title:get("title").value.trim(),Base:+get("base").value,Accent:+get("accent").value,Rim:+get("rim").checked,ShowSteps:+get("steps").checked};'+
    'var m=/[?&]return_to=([^&]+)/.exec(location.search);var url=m?decodeURIComponent(m[1]):"pebblejs://close#";'+
    'location.href=url+encodeURIComponent(JSON.stringify(v))};</script></html>';
}
var generation = 0;
function sync(value) {
  var current = ++generation;
  function send(n) {
    if (current !== generation) return;
    Pebble.sendAppMessage(value, function(){}, function(){
      if (n < 3) setTimeout(function(){send(n+1);},1000*(n+1));
    });
  }
  send(0);
}
Pebble.addEventListener('ready',function(){
  if (localStorage.getItem(key)) sync(load());
});
Pebble.addEventListener('showConfiguration',function(){
  Pebble.openURL('data:text/html;charset=utf-8,'+encodeURIComponent(page(load())));
});
Pebble.addEventListener('webviewclosed',function(e){
  if (!e.response || e.response === 'CANCELLED') return;
  var s;
  try {
    s = JSON.parse(e.response.charAt(0)==='{' ? e.response : decodeURIComponent(e.response));
  } catch (err) { return; }
  if (!valid(s)) return;
  var value = {Title:s.Title,Base:s.Base,Accent:s.Accent,ShowSteps:s.ShowSteps,Rim:s.Rim};
  localStorage.setItem(key,JSON.stringify(value));
  sync(value);
});
