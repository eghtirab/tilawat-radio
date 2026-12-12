'use strict';
const $=id=>document.getElementById(id), audio=$('audio'), main=$('main'), content=$('content');
const ico=k=>`<svg class="ico" aria-hidden="true"><use href="#i-${k}"/></svg>`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const norm=s=>String(s).normalize('NFKC').replace(/[\u0640\u064b-\u065f\u0670]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase().trim();
const num=n=>Number(n).toLocaleString('ar-EG');
function load(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(_){return d}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}}
const stations=new Map(data.stations.map(x=>[x.id,x])), reciters=new Map(data.reciters.map(x=>[x.id,x])), lessons=new Map(data.lessons.map(x=>[x.id,x]));
const stationKey=id=>`s:${id}`, trackKey=(r,s)=>`t:${r}:${s}`;
function get(key){const [mode,i,j]=key.split(':'), id=Number(i), s=Number(j);
 if(mode==='s'){const x=stations.get(id);return x&&{key,title:x.name,detail:x.sub,url:x.url,altUrl:x.url.includes('://backup.qurango.net/')?x.url.replace('://backup.qurango.net/','://qurango.net/'):null,live:true,hls:x.hls,video:x.video}}
 if(mode==='l'){const x=lessons.get(id);return x&&{key,title:x.name,detail:x.sub,url:x.url,live:false,lesson:true}}
 if(mode==='t'){const r=reciters.get(id);return r&&r.surahs.includes(s)?{key,title:`سورة ${data.suwar[s]}`,detail:r.name,url:r.server+String(s).padStart(3,'0')+'.mp3',live:false}:null}
 return null;
}
const favs=new Set(load('favs',[]).map(k=>typeof k==='number'?stationKey(k):k));
let recent=load('recent',[]).map(k=>typeof k==='number'?stationKey(k):k), page='radio', filter='all', profile=null, query='', current=null, queue=[], phase='idle', wanted=false, attempt=0, hls=null, libraryMode='surahs', lessonTopic='all', watch=null, retry=null, timer=null, timerEnd=0, toastTimer=null, lastFocus=null, playerFocus=null;
let last=load('last-play',null), lastSavedAt=0, seekOnLoad=0, restarts=[], lastAdvanceAt=0, lastMediaTime=0, sessionGuardUntil=0, stableSince=0, stallRecoveries=0;
const pages=[['radio','البثّ','radio'],['library','المكتبة','book'],['fav','المفضّلة','heart'],['history','الأخيرة','clock']];
const filters=[['all','الكل'],['featured','من حول العالم'],['fam','المشاهير'],['new','جديد'],['taj','مجوّد'],['read','روايات'],['gen','إذاعات'],['lesson','أذكار ودروس']];
const match=(s,q)=>norm(s).includes(norm(q)), title=(name,count)=>`<div class="browse-title"><h2>${name}</h2><span class="count" id="count">${count||''}</span></div>`;
const search=placeholder=>`<label class="search">${ico('find')}<input type="search" id="search" placeholder="${placeholder}" aria-label="${placeholder}" value="${esc(query)}" autocomplete="off"></label>`;
function nav(){ $('nav').innerHTML=pages.map(([id,label,i])=>`<button class="nav-btn" data-page="${id}"${id===page?' aria-current="page"':''}>${ico(i)}<span>${label}</span></button>`).join('') }
function go(p){page=p;profile=null;query='';nav();draw();main.scrollTop=0}
const topicFilters=[['all','الكل'],['tafsir','تفسير'],['tajwid','تجويد']];
function resumeCard(){const latest=get(last?.key||recent[0]||'');return latest?`<button class="resume" id="resume"><span class="art">${ico('play')}</span><span><small>آخر ما استمعت إليه</small><b>${esc(latest.title)}</b></span><span class="resume-tail">${esc(latest.live?'البثّ الآن':last?.at>2?'تابع من '+fmt(last.at):'استمع مجدّدًا')}</span></button>`:''}
function draw(){
 if(page==='radio')content.innerHTML=`<section class="hero"><img src="ornament.svg" alt=""><div class="hero-copy"><p class="eyebrow"><i class="dot"></i>بثّ مباشر من مكة</p><h1>الحرم المكي</h1><p>تابع البثّ المباشر من المسجد الحرام بالصوت والصورة.</p><button id="feature" class="gold">${ico('play')}شاهد البثّ</button></div></section><button id="installBtn" class="install-btn" hidden>${ico('download')}<span>تثبيت التطبيق</span><small>على الشاشة الرئيسية</small></button>${resumeCard()}${title('تصفّح المحطّات')}${search('ابحث عن قارئ أو إذاعة')}<div class="chips" aria-label="أقسام البث">${filters.map(([k,v])=>`<button class="chip" data-filter="${k}" aria-pressed="${filter===k}">${v}</button>`).join('')}</div><div id="results"></div>`;
 if(page==='library'){
  const r=reciters.get(profile);
  const modes=`<div class="chips library-modes" aria-label="أقسام المكتبة"><button class="chip" data-library="surahs" aria-pressed="${libraryMode==='surahs'}">التلاوات</button><button class="chip" data-library="lessons" aria-pressed="${libraryMode==='lessons'}">دروس مسجّلة</button></div>`;
  content.innerHTML=r?`<button id="profiles" class="back">${ico('back')} كلّ القرّاء</button><div class="page-intro"><p class="eyebrow">المكتبة الصوتية</p><h1>${esc(r.name)}</h1><p class="notice">${esc(r.sub)}</p></div>${search('ابحث عن سورة')}${title('السور')}<div id="results"></div>`:`<div class="page-intro"><p class="eyebrow">استماع عند الطلب</p><h1>المكتبة الصوتية</h1><p class="notice">تلاوات بالسورة، ودروس في التفسير والتجويد.</p></div>${modes}${search(libraryMode==='lessons'?'ابحث عن درس أو اسم':'ابحث عن قارئ')}${libraryMode==='lessons'?`<div class="chips" aria-label="موضوع الدرس">${topicFilters.map(([k,v])=>`<button class="chip" data-topic="${k}" aria-pressed="${lessonTopic===k}">${v}</button>`).join('')}</div>`:''}${title(libraryMode==='lessons'?'الدروس المسجّلة':'القرّاء الجدد')}<div id="results"></div>`;
 }
 if(page==='fav'||page==='history')content.innerHTML=`<div class="page-intro"><p class="eyebrow">مكتبتي</p><h1>${page==='fav'?'المفضّلة':'استمعت مؤخرًا'}</h1></div>${title(page==='fav'?'ما حفظتَه':'آخر الاختيارات')}<div id="results"></div>`;
 if($('search'))$('search').addEventListener('input',e=>{query=e.target.value;results()});
 results();refreshInstallBtn();
}
function filterStation(s){switch(filter){case 'featured':return s.featured;case 'fam':return s.fam;case 'new':return s.new;case 'taj':return s.sub==='مجوّد';case 'read':return /رواية|الأصبهاني/.test(s.sub);case 'gen':return s.cat==='general';case 'lesson':return s.cat===filter;default:return true}}
function card(key,label,sub,icon,newTag=false,prof=false){const isFav=favs.has(key);return `<article class="card${current&&current.key===key?' current':''}"><button class="card-main" ${prof?'data-profile':'data-play'}="${key}"><span class="art">${ico(icon)}</span><b>${esc(label)}</b><small>${esc(sub)}</small></button>${newTag?'<span class="new">جديد</span>':''}${prof?'':`<button class="icon-btn fav" data-fav="${key}" aria-label="المفضّلة: ${esc(label)}" aria-pressed="${isFav}">${ico('heart')}</button>`}</article>`}
function results(){let rows=[], html='';
 if(page==='radio'){rows=data.stations.filter(s=>filterStation(s)&&match(s.name+' '+s.sub,query)).sort((a,b)=>filter==='all'?Number(Boolean(b.featured))-Number(Boolean(a.featured))||Number(Boolean(b.fam))-Number(Boolean(a.fam)):0); html=rows.map(s=>card(stationKey(s.id),s.name,s.sub,s.video?'play':'radio',s.new)).join('')}
 else if(page==='library'&&libraryMode==='lessons'){rows=data.lessons.filter(x=>(lessonTopic==='all'||lessonTopic===x.topic)&&match(x.name+' '+x.sub,query));html=rows.map(x=>card('l:'+x.id,x.name,x.sub,'book')).join('')}
 else if(page==='library'&&!profile){rows=data.reciters.filter(r=>match(r.name,query));html=rows.map(r=>card(r.id,r.name,`${num(r.surahs.length)} سورة`,'book',true,true)).join('')}
 else if(page==='library'){const r=reciters.get(profile);rows=r.surahs.filter(s=>match(data.suwar[s]+' '+s+' '+num(s),query));html=rows.map(s=>{const key=trackKey(r.id,s);return `<button class="surah${current&&current.key===key?' current':''}" data-play="${key}"><span class="number">${num(s)}</span><b>${esc('سورة '+data.suwar[s])}</b>${ico('play')}</button>`}).join('')}
 else{rows=(page==='fav'?[...favs]:recent).map(get).filter(Boolean);html=rows.map(x=>card(x.key,x.title,x.detail,x.live?'radio':'book')).join('')}
 $('count').textContent=num(rows.length)+(page==='radio'?' محطة':'');
 $('results').className=page==='library'&&profile?'':'cards';
 if(rows.length)$('results').innerHTML=html;
 else{$('results').className='';$('results').innerHTML=`<p class="empty">${page==='fav'?'اضغط على القلب لحفظ محطة أو تلاوة أو درس.':page==='history'?'ستظهر هنا المحطّات والتلاوات والدروس بعد تشغيلها.':'لا توجد نتائج مطابقة.'}</p>`}
}
function toggleFav(key){if(!get(key))return;if(favs.has(key)){favs.delete(key);say('أُزيلت من المفضّلة')}else{favs.add(key);say('حُفظت في المفضّلة')}save('favs',[...favs]);if(page==='fav')results();else document.querySelectorAll('[data-fav]').forEach(b=>{if(b.dataset.fav===key)b.setAttribute('aria-pressed',favs.has(key))});paint()}
const status={idle:'',loading:'جارٍ الاتصال…',buffer:'جارٍ التحميل…',retry:'إعادة الاتصال…',playing:'قيد التشغيل',paused:'متوقّف مؤقتًا',error:'تعذّر التشغيل. اضغط لإعادة المحاولة.',ended:'انتهى التشغيل'};
function say(t,ms){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,ms||2300)}
function paint(){if(!current)return;const playing=phase==='playing', active=wanted&&phase!=='ended'&&phase!=='error';
 const message=phase==='playing'&&current.live?'بثّ مباشر · الآن':status[phase];
 $('mini').hidden=false;$('mini-title').textContent=current.title;$('mini-state').textContent=message;
 $('p-title').textContent=current.title;$('p-name').textContent=current.detail;$('p-state').textContent=message;$('mode').textContent=current.live?'البثّ المباشر':current.lesson?'درس مسجّل':'المكتبة الصوتية';
 $('video-slot').hidden=!current.video;$('record-art').hidden=Boolean(current.video);
 $('progress').hidden=current.live;$('prev').disabled=queue.length<2;$('next').disabled=queue.length<2;$('playfav').innerHTML=ico('heart');$('playfav').setAttribute('aria-label','المفضّلة');$('playfav').setAttribute('aria-pressed',favs.has(current.key));
 for(const id of ['play','mini-play']){$(id).innerHTML=ico(active?'pause':'play');$(id).setAttribute('aria-label',active?'إيقاف مؤقت':'تشغيل')}
 document.querySelectorAll('[data-play]').forEach(b=>{const el=b.closest('article')||b;el.classList.toggle('current',b.dataset.play===current.key)});
 if('mediaSession' in navigator)try{navigator.mediaSession.playbackState=playing?'playing':'paused'}catch(_){}
}
function clear(){clearInterval(watch);watch=null;clearTimeout(retry);retry=null}
function noteProgress(){lastAdvanceAt=Date.now();lastMediaTime=audio.currentTime}
function remember(force=false){if(!current||!current.hasPlayed)return;const now=Date.now();if(!force&&now-lastSavedAt<4000)return;
 lastSavedAt=now;last={key:current.key,at:current.live?0:audio.currentTime};save('last-play',last)}
function awaitProgress(){clearInterval(watch);noteProgress();watch=setInterval(()=>{
 if(!wanted)return;const now=Date.now();
 if(audio.currentTime>lastMediaTime+0.12){noteProgress();stallRecoveries=0;
  if(phase==='playing'){if(!stableSince)stableSince=now;else if(now-stableSince>=45000){restarts=[];stableSince=now}}
  return}
 if(now-lastAdvanceAt>(current.hasPlayed?12000:18000)){
  if(hls&&stallRecoveries<2){stallRecoveries++;phase='buffer';stableSince=0;noteProgress();paint();hls.startLoad();tryMedia(attempt)}
  else fail()}
 },1000)}
function releaseMedia(){if(hls){hls.destroy();hls=null}audio.pause();audio.removeAttribute('src');audio.load()}
function tryMedia(a){const p=audio.play();if(p)p.catch(e=>{if(a===attempt&&e.name!=='AbortError')fail()})}
function sourceUrl(){return current.altUrl&&restarts.length%2===1?current.altUrl:current.url}
function startSource(){if(!wanted||!current)return;clear();const a=++attempt;
 phase='loading';stableSince=0;stallRecoveries=0;sessionGuardUntil=Date.now()+400;releaseMedia();paint();awaitProgress();
 if(current.hls&&window.Hls&&Hls.isSupported()){
  const engine=hls=new Hls({enableWorker:true,capLevelToPlayerSize:true,startLevel:-1,maxBufferLength:60,maxMaxBufferLength:120,maxBufferSize:30000000,backBufferLength:30,enableWebVTT:false,enableIMSC1:false,enableCEA708Captions:false,liveSyncDuration:24,liveMaxLatencyDuration:60,fragLoadingMaxRetry:6,fragLoadingRetryDelay:500,fragLoadingMaxRetryTimeout:8000,manifestLoadingMaxRetry:4,manifestLoadingRetryDelay:500,manifestLoadingMaxRetryTimeout:8000,levelLoadingMaxRetry:4,levelLoadingRetryDelay:500,levelLoadingMaxRetryTimeout:8000});
  let netRecoveries=0, mediaRecoveries=0;
  engine.on(Hls.Events.ERROR,(_e,x)=>{if(a!==attempt||engine!==hls||!wanted||!x.fatal)return;
   if(x.type===Hls.ErrorTypes.NETWORK_ERROR&&netRecoveries<3){netRecoveries++;phase='buffer';stableSince=0;noteProgress();paint();
    setTimeout(()=>{if(a===attempt&&engine===hls&&wanted){noteProgress();engine.startLoad();tryMedia(a)}},500*Math.pow(2,netRecoveries-1));return}
   if(x.type===Hls.ErrorTypes.MEDIA_ERROR&&mediaRecoveries<2){mediaRecoveries++;phase='buffer';stableSince=0;noteProgress();paint();engine.recoverMediaError();tryMedia(a);return}
   fail()});
  engine.on(Hls.Events.MEDIA_ATTACHED,()=>{if(a===attempt&&engine===hls)engine.loadSource(current.url)});
  engine.attachMedia(audio);tryMedia(a);
 }else{audio.src=sourceUrl();tryMedia(a)}
}
function fail(){if(!wanted||!current||phase==='retry'||phase==='error')return;clear();stableSince=0;
 const now=Date.now();restarts=restarts.filter(t=>now-t<300000);
 if(restarts.length<5){restarts.push(now);phase='retry';paint();if(!current.live&&Number.isFinite(audio.currentTime)&&audio.currentTime>0)seekOnLoad=audio.currentTime;retry=setTimeout(startSource,[800,1500,3000,5000,8000][restarts.length-1])}
 else{remember(true);wanted=false;phase='error';attempt++;releaseMedia();paint();say(status.error)}
}
function playKey(key,keys,resumeAt=0){const x=get(key);if(!x)return;
 remember(true);current=x;queue=keys&&keys.length?keys:[key];wanted=true;restarts=[];seekOnLoad=x.live?0:resumeAt;startSource();updateProgress();
 if('mediaSession' in navigator&&'MediaMetadata' in window)try{navigator.mediaSession.metadata=new MediaMetadata({title:x.title,artist:x.detail,album:'إذاعة التلاوات'})}catch(_){}
}
function toggle(){if(!current)return;if(wanted){pause();return}wanted=true;restarts=[];
 if(current.live||phase!=='paused'||audio.error){startSource();return}
 phase='loading';paint();awaitProgress();tryMedia(attempt);
}
function pause(){remember(true);clear();attempt++;wanted=false;stableSince=0;audio.pause();if(current&&current.live)releaseMedia();phase='paused';paint()}
function step(delta){if(!current||queue.length<2)return;const n=(queue.indexOf(current.key)+delta+queue.length)%queue.length;playKey(queue[n],queue)}
function fmt(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
function updateProgress(){const d=Number.isFinite(audio.duration)?audio.duration:0;$('seek').max=d||0;$('seek').disabled=!d;$('seek').value=audio.currentTime||0;$('elapsed').textContent=fmt(audio.currentTime);$('duration').textContent=fmt(d)}
audio.addEventListener('playing',()=>{if(!wanted||!current||phase==='retry'||phase==='error')return;if(!current.hasPlayed||audio.currentTime>lastMediaTime+0.12)noteProgress();if(!stableSince)stableSince=Date.now();phase='playing';if(!current.hasPlayed){current.hasPlayed=true;remember(true);recent=[current.key,...recent.filter(k=>k!==current.key)].slice(0,30);save('recent',recent);if(page==='history')results()}paint()});
for(const e of ['waiting','stalled'])audio.addEventListener(e,()=>{if(wanted&&phase==='playing'){phase='buffer';stableSince=0;paint()}});
audio.addEventListener('pause',()=>{if(wanted&&phase==='playing'&&!audio.ended&&Date.now()>sessionGuardUntil&&!current.live){remember(true);clear();wanted=false;phase='paused';paint()}});
audio.addEventListener('error',()=>{if(audio.error)fail()});audio.addEventListener('ended',()=>{if(!wanted)return;if(current.live){fail();return}wanted=false;clear();phase='ended';last={key:current.key,at:0};save('last-play',last);paint()});
audio.addEventListener('loadedmetadata',()=>{if(seekOnLoad>2&&Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(seekOnLoad,audio.duration-1));seekOnLoad=0;updateProgress()});
for(const e of ['durationchange','timeupdate'])audio.addEventListener(e,updateProgress);
audio.addEventListener('timeupdate',()=>{if(wanted&&current?.hasPlayed){if(audio.currentTime>lastMediaTime+0.12){noteProgress();if(phase==='buffer'){phase='playing';paint()}}remember()}});
window.addEventListener('pagehide',()=>remember(true));
$('seek').addEventListener('input',()=>{if(Number.isFinite(audio.duration))audio.currentTime=Number($('seek').value)});
function showPlayer(){if(current){playerFocus=document.activeElement;$('player').hidden=false;$('app').setAttribute('inert','');$('collapse').focus();paint()}}
function hidePlayer(){$('player').hidden=true;if(page==='radio'){const old=$('resume');if(old)old.remove();const hero=content.querySelector('.hero');if(hero)hero.insertAdjacentHTML('afterend',resumeCard())}$('app').removeAttribute('inert');if(playerFocus&&playerFocus.isConnected)playerFocus.focus()}
function sheet(t,html){lastFocus=document.activeElement;$('sheet-title').textContent=t;$('sheet-content').innerHTML=html;$('shade').hidden=false;($('player').hidden?$('app'):$('player')).setAttribute('inert','');$('sheet-close').focus()}
function closeSheet(){$('shade').hidden=true;($('player').hidden?$('app'):$('player')).removeAttribute('inert');if(lastFocus&&lastFocus.isConnected)lastFocus.focus()}
function timerLabel(){const n=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));$('sleep').classList.toggle('active',!!timerEnd);$('sleep').querySelector('span').textContent=timerEnd?`يتوقّف بعد ${fmt(n)}`:'مؤقّت النوم';if(timerEnd&&n===0){clearInterval(timer);timerEnd=0;pause();timerLabel();say('توقّف التشغيل عند انتهاء المؤقّت')}}
function setTimer(m){clearInterval(timer);timerEnd=m?Date.now()+m*60000:0;if(m)timer=setInterval(timerLabel,1000);timerLabel();closeSheet();say(m?`سيتوقّف التشغيل بعد ${num(m)} دقيقة`:'أُلغي المؤقّت')}
for(const id of ['play','mini-play'])$(id).addEventListener('click',toggle);
$('playfav').onclick=()=>current&&toggleFav(current.key);$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('expand').onclick=showPlayer;$('collapse').onclick=hidePlayer;$('sheet-close').onclick=closeSheet;
$('shade').onclick=e=>{if(e.target===$('shade'))closeSheet();const b=e.target.closest('[data-timer]');if(b)setTimer(Number(b.dataset.timer));const c=e.target.closest('[data-install-copy]');if(c)copyInstallLink(c);const x=e.target.closest('[data-install-close]');if(x){closeSheet();if(x.dataset.installClose)say(x.dataset.installClose,6500)}};
$('sleep').onclick=()=>sheet('مؤقّت النوم','<p>أوقف التشغيل تلقائيًا بعد مدّة تختارها.</p><div class="timer-buttons">'+[15,30,45,60,90].map(m=>`<button class="soft" data-timer="${m}">${num(m)} دقيقة</button>`).join('')+'<button class="soft" data-timer="0">بدون مؤقّت</button></div>');
$('info').onclick=()=>sheet('عن إذاعة التلاوات','<p>استمع إلى البثّ المباشر والتلاوات والدروس المسجّلة. البثّ من جهات الإذاعة الأصلية وMP3 Quran وQurango، والتسجيلات التعليمية من إسلام هاوس.</p><p>يتطلّب تشغيل الصوت اتصالًا بالإنترنت. تُحفظ المفضّلة وقائمة الاستماع الأخيرة على هذا الجهاز فقط.</p>');
$('nav').onclick=e=>{const b=e.target.closest('[data-page]');if(b)go(b.dataset.page)};
content.onclick=e=>{const f=e.target.closest('button');if(!f)return;
 if(f.id==='resume'){const k=last?.key||recent[0];if(k){if(current?.key===k&&wanted){showPlayer();return}const at=last?.at||0;playKey(k,[k],at);showPlayer()}return}
 if(f.id==='installBtn'){installApp();return}
 if(f.id==='feature'){playKey(stationKey(210001),data.stations.filter(s=>s.featured).map(s=>stationKey(s.id)));showPlayer();return}
 if(f.dataset.topic){lessonTopic=f.dataset.topic;content.querySelectorAll('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',b===f));results();return}
 if(f.dataset.library){libraryMode=f.dataset.library;profile=null;query='';draw();main.scrollTop=0;return}
 if(f.id==='profiles'){go('library');return}
 if(f.dataset.filter){filter=f.dataset.filter;content.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b===f));results();return}
 if(f.dataset.fav){toggleFav(f.dataset.fav);return}
 if(f.dataset.profile){profile=Number(f.dataset.profile);query='';draw();main.scrollTop=0;return}
 if(f.dataset.play){const all=page==='library'&&profile?reciters.get(profile).surahs.map(s=>trackKey(profile,s)):[...$('results').querySelectorAll('[data-play]')].map(b=>b.dataset.play);playKey(f.dataset.play,all);showPlayer()}
};
window.appBack=()=>{if(!$('shade').hidden){closeSheet();return true}if(!$('player').hidden){hidePlayer();return true}if(profile){go('library');return true}if(page!=='radio'){go('radio');return true}return false};
window.addEventListener('keydown',e=>{if(e.key==='Escape')window.appBack()});
if('mediaSession' in navigator)for(const [k,f] of Object.entries({play:()=>!wanted&&toggle(),pause,previoustrack:()=>step(-1),nexttrack:()=>step(1)}))try{navigator.mediaSession.setActionHandler(k,f)}catch(_){}

/* ---- «تثبيت التطبيق» (PWA install, same instructions as «اغتراب») ---- */
const INSTALL_URL='https://eghtirab.github.io/tilawat-radio/';
const INSTALL_CHROME_INTENT='intent://eghtirab.github.io/tilawat-radio/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Feghtirab.github.io%2Ftilawat-radio%2F;end';
let installPromptEvent=null,installPromptDismissed=false,appInstalled=false;
function installEnvironment(){const ua=navigator.userAgent||'';
 const ios=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/Android/i.test(ua);
 return {inApp:/Instagram|FBAN|FBAV|;\s*wv\b/i.test(ua),ios,android,desktop:!ios&&!android};}
function isStandalone(){try{return appInstalled||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true}catch(_){return appInstalled}}
function refreshInstallBtn(){const b=$('installBtn');if(b)b.hidden=isStandalone();}
const installSteps=steps=>`<ol class="install-steps">${steps.map(x=>`<li>${x}</li>`).join('')}</ol>`;
const installRoute=chips=>`<div class="install-route" aria-hidden="true">${chips.map((c,i)=>(i?'<span class="arr">←</span>':'')+`<span class="chip${c==='•••'?' dots':''}">${c}</span>`).join('')}</div>`;
const installCopyBlock=primary=>`<div class="install-actions"><button type="button" class="install-action${primary?' gold-action':''}" data-install-copy>انسخ الرابط</button></div><input class="install-url" type="text" readonly value="${INSTALL_URL}" aria-label="رابط موقع إذاعة التلاوات"><p class="install-status" aria-live="polite"></p>`;
const installCloseAction=hint=>`<div class="install-actions"><button type="button" class="install-action" data-install-close="${hint?esc(hint):''}">${hint?'فهمت — أغلق وأكمل بنفسي':'حسنًا'}</button></div>`;
function copyInstallLink(btn){const status=document.querySelector('.install-status'),input=document.querySelector('.install-url');
 const done=()=>{btn.textContent='تم نسخ الرابط ✓';if(status)status.textContent='تم النسخ — الصقه في المتصفح لمتابعة التثبيت.'};
 const fail=()=>{if(status)status.textContent='تعذّر النسخ تلقائيًا — حدّد الرابط وانسخه يدويًا.';if(input){input.focus();input.select()}};
 const fallback=()=>{const ta=document.createElement('textarea');ta.value=INSTALL_URL;ta.readOnly=true;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,ta.value.length);let copied=false;try{copied=document.execCommand('copy')}catch(_){}document.body.removeChild(ta);if(copied)done();else fail()};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(INSTALL_URL).then(done,fallback);else fallback();}
function openInstallSheet(){const env=installEnvironment();let title,html;
 if(env.inApp&&env.android){title='افتح إذاعة التلاوات في المتصفح أولاً';
  html=`<p>لا يمكن تثبيت التطبيق من داخل إنستغرام أو فيسبوك. افتح الموقع في Chrome أولاً، ثم ثبّته من هناك.</p><div class="install-actions"><a class="install-action gold-action" href="${INSTALL_CHROME_INTENT}">افتح في المتصفح</a></div>${installCopyBlock(false)}<h4>أو افتحه يدويًا:</h4>${installSteps(['اضغط قائمة ⋯ في إنستغرام أو فيسبوك.','اختر «فتح في المتصفح» (Open in browser).','بعد فتح الموقع في Chrome، اضغط «تثبيت التطبيق» أو قائمة ⋮ ثم «تثبيت التطبيق».'])}`;}
 else if(env.inApp&&env.ios){title='افتح إذاعة التلاوات في Safari أولاً';
  html=`<p>لا يمكن تثبيت التطبيق من داخل إنستغرام أو فيسبوك. انسخ الرابط والصقه في Safari، ثم أضفه إلى الشاشة الرئيسية.</p>${installCopyBlock(true)}${installRoute(['•••','مشاركة','إضافة إلى الشاشة الرئيسية','إضافة'])}${installSteps(['اضغط «انسخ الرابط».','افتح Safari والصق الرابط في شريط العنوان، وانتظر حتى يفتح موقع «إذاعة التلاوات» كاملًا.','اضغط النقاط الثلاث ••• بجانب شريط العنوان أسفل الشاشة، ثم اختر «مشاركة». وإن ظهر زر المشاركة ⬆ مباشرة فاضغطه.','مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية»، ثم اضغط «إضافة».'])}`;}
 else if(env.inApp){title='افتح إذاعة التلاوات في المتصفح أولاً';
  html=`<p>لا يمكن تثبيت التطبيق من داخل هذا التطبيق. انسخ الرابط وافتحه في متصفح الجهاز، ثم ثبّته من هناك.</p>${installCopyBlock(true)}${installSteps(['اضغط «انسخ الرابط».','الصقه في متصفح الجهاز وافتح الموقع.','اضغط «تثبيت التطبيق» أو اختر التثبيت من قائمة المتصفح.'])}`;}
 else if(env.ios){title='إضافة إذاعة التلاوات إلى الشاشة الرئيسية';
  html=`<p>آبل لا تسمح لأي موقع بالتثبيت التلقائي على iPhone، فالإضافة تتم من Safari نفسه — وإغلاق هذه الورقة لا يثبّت شيئًا، بل يتركك تكمل الخطوات:</p>${installRoute(['•••','مشاركة','إضافة إلى الشاشة الرئيسية','إضافة'])}${installSteps(['تأكد أن موقع «إذاعة التلاوات» مفتوح كاملًا في Safari، لا شاشة البحث.','اضغط النقاط الثلاث ••• بجانب شريط العنوان أسفل الشاشة، ثم اختر «مشاركة». وإن ظهر زر المشاركة ⬆ مباشرة — كما في الإصدارات الأقدم — فاضغطه.','مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية». وإن لم تجدها، مرّر إلى آخر القائمة واضغط «تحرير الإجراءات» ثم فعّلها.','اترك خيار «فتح كتطبيق ويب» مفعّلًا إن ظهر، ثم اضغط «إضافة».'])}${installCloseAction('الآن: ••• بجانب شريط العنوان ← مشاركة ← إضافة إلى الشاشة الرئيسية ← إضافة')}`;}
 else{title='تثبيت تطبيق إذاعة التلاوات';
  html=`<p>${installPromptDismissed?'يمكنك إكمال التثبيت من قائمة المتصفح:':'إذا لم تظهر نافذة التثبيت الآن، يمكنك تثبيته من قائمة المتصفح:'}</p>${installSteps(['اضغط قائمة ⋮ في المتصفح، أو أيقونة التثبيت في شريط العنوان إن ظهرت.','اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».','أكّد التثبيت، وسيظهر «إذاعة التلاوات» على جهازك كتطبيق.'])}${installCloseAction('')}`;}
 sheet(title,html);}
function installApp(){const p=installPromptEvent;
 if(p){installPromptEvent=null;
  try{const r=p.prompt();if(r&&r.catch)r.catch(()=>{installPromptDismissed=true});
   if(p.userChoice&&p.userChoice.then)p.userChoice.then(choice=>{if(choice&&choice.outcome==='accepted'){appInstalled=true;refreshInstallBtn()}else installPromptDismissed=true},()=>{installPromptDismissed=true});
  }catch(_){installPromptDismissed=true;openInstallSheet()}
  return;}
 openInstallSheet();}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPromptEvent=e;refreshInstallBtn()});
window.addEventListener('appinstalled',()=>{installPromptEvent=null;appInstalled=true;refreshInstallBtn()});
try{const sq=window.matchMedia('(display-mode: standalone)');if(sq.addEventListener)sq.addEventListener('change',refreshInstallBtn);else if(sq.addListener)sq.addListener(refreshInstallBtn)}catch(_){}
if('serviceWorker' in navigator)window.addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{})});
nav();draw();
