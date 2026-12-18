var key = 'pulse.round.v1';
var defaults = {Title:'Pebble', Base:0, Accent:0, ShowSteps:1, Rim:1};
// Preserve the original IDs for black and white.
var bases = {0:['Black','ブラック'], 4:['White','ホワイト']};
var accents = {0:['Lime','ライム'],1:['Cyan','シアン'],2:['Blue','ブルー'],
  4:['Red','レッド'],5:['Pink','ピンク'],6:['Purple','パープル'],7:['Monochrome','モノクロ']};

function validLogo(value) {
  if (value === undefined) return true;
  if (typeof value !== 'string' || !/^[012][0-3]([0-9a-f]{360})?$/.test(value)) return false;
  return value.length===2 ? value[0]!=='1' : /[1-9a-f]/.test(value.slice(2));
}
function valid(s) {
  return s && validLogo(s.Logo) && typeof s.Title === 'string' && /^[ -~]{0,10}$/.test(s.Title) &&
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
// Runs inside the settings WebView. Only the packed mask leaves this page.
function logoEditor(saved) {
  var mode=get('mode'), tint=get('tint'), file=get('file'), preview=get('preview');
  var bits=saved.slice(2), pixels, serial=0, busy=false;
  var light=['#55ff00','#00ffff','#00aaff','','#ff0000','#ff00aa','#aa55ff','#fff'];
  var dark=['#00aa00','#005555','#0055aa','','#aa0000','#aa0055','#5500aa','#000'];
  function render() {
    var active=mode.value=='1', white=get('base').value=='4';
    get('textPanel').hidden=mode.value!='0';
    get('logoPanel').hidden=!active;
    get('adjust').hidden=!pixels;
    get('remove').disabled=!bits && !pixels && !busy;
    get('save').disabled=active && (!bits || busy);
    get('empty').hidden=!!bits || busy;
    if (!active) return;
    var ctx=preview.getContext('2d'), bg=white?'#fff':'#000', fg=white?'#000':'#fff';
    var accent=(white?dark:light)[get('accent').value];
    var color=[fg,accent,'#fff','#000'][+tint.value];
    get('contrast').hidden=color!==bg || !bits;
    ctx.fillStyle=bg;ctx.fillRect(0,0,80,18);
    ctx.fillStyle=color;
    for(var i=0;i<bits.length;i+=2){
      var byte=parseInt(bits.slice(i,i+2),16);
      for(var j=0;j<8;j++) if(byte&(1<<j)) ctx.fillRect((i*4)%80+j,Math.floor(i/20),1,1);
    }
  }
  function convert(){
    if(!pixels) return;
    var value='', threshold=+get('threshold').value, invert=get('invert').checked;
    for(var i=0;i<pixels.length;i+=32){
      var byte=0;
      for(var j=0;j<8;j++){
        var p=i+j*4, gray=(pixels[p]*299+pixels[p+1]*587+pixels[p+2]*114)/1000;
        if(pixels[p+3]>=80 && (invert ? gray>=threshold : gray<threshold)) byte|=1<<j;
      }
      value+=('0'+byte.toString(16)).slice(-2);
    }
    bits=/[1-9a-f]/.test(value)?value:'';
    render();
  }
  function clear(){
    serial++;busy=false;bits='';pixels=null;file.value='';
    get('error').hidden=true;get('invert').checked=false;get('threshold').value=150;
    render();
  }
  file.onchange=function(){
    var f=file.files[0];if(!f)return;
    var id=++serial;
    function fail(){
      if(id!==serial)return;
      get('error').hidden=false;file.value='';busy=false;render();
    }
    if(f.size>5242880 || !/^image\/(png|jpeg)$/.test(f.type))return fail();
    get('error').hidden=true;busy=true;render();
    var reader=new FileReader();
    reader.onerror=fail;
    reader.onload=function(){
      if(id!==serial)return;
      var img=new Image();
      img.onerror=fail;
      img.onload=function(){
        if(id!==serial)return;
        try{
          var canvas=document.createElement('canvas');canvas.width=80;canvas.height=18;
          var ctx=canvas.getContext('2d'), scale=Math.min(80/img.width,18/img.height);
          var w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));
          ctx.imageSmoothingQuality='high';
          ctx.drawImage(img,Math.floor((80-w)/2),Math.floor((18-h)/2),w,h);
          pixels=ctx.getImageData(0,0,80,18).data;
          busy=false;get('threshold').value=150;get('invert').checked=false;convert();
          if(!bits){get('invert').checked=true;convert();}
        }catch(e){fail();}
      };
      img.src=reader.result;
    };
    reader.readAsDataURL(f);
  };
  get('threshold').oninput=get('invert').onchange=convert;
  get('remove').onclick=function(){clear();mode.value='0';render();};
  mode.onchange=tint.onchange=get('base').onchange=get('accent').onchange=render;
  render();
  return {
    reset:function(){mode.value='0';tint.value='0';clear();},
    save:function(v){
      if(mode.value=='1' && (busy || !bits))return false;
      if(mode.value!='0'||bits)v.Logo=String(mode.value)+String(tint.value)+bits;
      return true;
    }
  };
}
function page(s) {
  var logo=s.Logo||'00';
  var title = s.Title.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return '<!doctype html><html lang="en"><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>Round Seven</title><style>'+
    '*{box-sizing:border-box}body{margin:24px auto;padding:0 20px;max-width:460px;background:#141619;color:white;font:16px system-ui,sans-serif}'+
    'h1{font-size:25px;color:#cfec96}label{display:block;margin:20px 0 5px}small{color:#b5b9be}'+
    'input,select,button{font:inherit;border:1px solid #46494e;background:#24272b;color:white;border-radius:10px;padding:12px;width:100%;margin-top:7px}'+
    'input[type=checkbox]{width:22px;height:22px;vertical-align:middle;accent-color:#aaff00;margin:0 8px 0 0}'+
    'button{margin-top:18px}button[type=submit]{background:#cbe995;color:#141619;font-weight:bold}canvas{display:block;image-rendering:pixelated;width:100%;margin:18px 0;padding:10px;border:1px solid #555;border-radius:10px}button:disabled{opacity:.45}#error,#contrast{color:#ffbd87}[hidden]{display:none!important}</style>'+
    '<button type="button" id="lang" style="float:right;width:auto;margin:0;padding:6px 12px">日本語</button>'+
    '<h1>Round Seven</h1><form id="settings">'+
    select('mode',text('Top display','上部の表示'),{0:['Custom text','自由テキスト'],1:['Custom logo','カスタムロゴ'],2:['Off','非表示']},+logo[0])+
    '<div id="logoPanel" hidden><label>'+text('Choose an image','画像を選択')+'<input type="file" id="file" accept="image/png,image/jpeg"></label>'+
    '<small>'+text('PNG or JPEG up to 5 MB. Converted on this phone to 80 × 18 pixels.','PNG・JPEG（5MBまで）。スマホ内で80×18ピクセルに変換します。')+'</small>'+
    '<p id="error" role="alert" hidden>'+text('Could not read this image. Try a smaller PNG or JPEG.','画像を読み込めません。小さなPNGかJPEGをお試しください。')+'</p>'+
    '<canvas id="preview" width="80" height="18"></canvas>'+
    '<small id="empty">'+text('Choose an image or adjust the threshold until the logo appears.','画像を選ぶか、ロゴが見えるようにしきい値を調整してください。')+'</small>'+
    '<small id="contrast" hidden>'+text('Logo matches background. Try Auto.','背景と同色です。自動をお試しください。')+'</small>'+
    '<div id="adjust" hidden><label>'+text('Threshold','しきい値')+'<input type="range" id="threshold" min="1" max="255" value="150"></label>'+
    '<label><input type="checkbox" id="invert">'+text('Use light pixels','明るい部分を使う')+'</label></div>'+
    select('tint',text('Logo color','ロゴの色'),{0:['Auto','自動'],1:['Accent','アクセントカラー'],2:['White','白'],3:['Black','黒']},+logo[1])+
    '<button id="remove" type="button">'+text('Remove logo and use text','ロゴを削除してテキストに戻す')+'</button></div><div id="textPanel">'+
    '<label>'+text('Top label','上部の文字')+'<input id="title" maxlength="10" pattern="[ -~]{0,10}" autocapitalize="off" autocomplete="off" value="'+title+'"></label>'+
    '<small>'+text('Up to 10 ASCII characters. Leave blank to hide.','半角英数字・記号で10文字まで。空欄で非表示。')+'</small>'+
    '</div>'+select('base',text('Background','背景色'),bases,s.Base)+select('accent',text('Accent color','アクセントカラー'),accents,s.Accent)+
    '<small>'+text('Text and accent colors are darker on white.','白背景では、文字と差し色が濃くなります。')+'</small>'+
    '<label><input type="checkbox" id="rim"'+(s.Rim?' checked':'')+'>'+text('Show ring','リングを表示')+'</label>'+
    '<label><input type="checkbox" id="steps"'+(s.ShowSteps?' checked':'')+'>'+text('Show step count and footprints','歩数と足あとを表示')+'</label>'+
    '<button id="save" type="submit">'+text('Save to watch','時計に保存')+'</button><button type="button" id="reset">'+text('Restore defaults','初期値に戻す')+'</button></form>'+
    '<script>function get(id){return document.getElementById(id)}'+
    'var labels=document.querySelectorAll("[data-ja]");'+
    'function language(ja){document.documentElement.lang=ja?"ja":"en";get("lang").textContent=ja?"English":"日本語";'+
    'for(var i=0;i<labels.length;i++){var el=labels[i];if(!el.hasAttribute("data-en"))el.setAttribute("data-en",el.textContent);el.textContent=el.getAttribute(ja?"data-ja":"data-en");}}'+
    'language(/^ja([-_]|$)/i.test(navigator.language||""));'+
    'get("lang").onclick=function(){language(document.documentElement.lang!=="ja")};'+
    'var editor=('+logoEditor.toString()+')("'+logo+'");'+
    'get("reset").onclick=function(){get("title").value="Pebble";get("base").value=get("accent").value=0;get("rim").checked=true;get("steps").checked=true;editor.reset()};'+
    'get("settings").onsubmit=function(e){e.preventDefault();var v={Title:get("title").value.trim(),Base:+get("base").value,Accent:+get("accent").value,Rim:+get("rim").checked,ShowSteps:+get("steps").checked};if(!editor.save(v))return;'+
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
  if (s.Logo !== undefined) value.Logo=s.Logo;
  localStorage.setItem(key,JSON.stringify(value));
  sync(value);
});
