const $ = s => document.querySelector(s);
const portraitFiles={'Луна':'luna','Марк':'mark','Элиас':'elias','Кай':'kai'};
function portrait(name){const img=document.createElement('img');img.src='/images/'+portraitFiles[name]+'-dossier.png';img.alt=name;img.className='avatar-portrait';return img;}
const BASE_SETTINGS={username:'',about:'',role:'',location:'',direction:'',tone:'natural',length:'medium',narration:'balanced',theme:'character',wallpaper:'portrait',text_size:'medium',enter_send:true,show_avatars:true};
let preferencesBundle={defaults:{...BASE_SETTINGS},chats:{}},settingsScope='chat',settingsCharacter='Луна';
function chatPreferences(name=activeCharacter){return {...BASE_SETTINGS,...preferencesBundle.defaults,...(preferencesBundle.chats[name]||{})};}
let user = null, activeCharacter = 'Луна', busy = false, stories = [], conversations = [], inboxFilter = 'all', inboxError = ''; 
const characters = {'Луна':['☾','Ты нашёл дорогу. Лес давно шепчет о тебе. За какой историей ты пришёл?'],'Марк':['♫','Я как раз дописывал мелодию. Расскажешь, что у тебя на душе?'],'Элиас':['◇','Располагайся и расскажи, что случилось. В этой истории важна каждая деталь.'],'Кай':['⚓','На палубе свободное место. Забирайся — куда держим курс?']};
async function api(path, data) {
 const r = await fetch('/api/'+path, data === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const result = await r.json(); if(!r.ok) throw new Error(result.error || 'Ошибка сервера.'); return result;
}
function notice(text) { $('#notice').textContent=text; }
function account() {
 $('.login').textContent=user ? user.email.split('@')[0] : 'Войти';
 $('#accountName').textContent=user ? user.email : 'Гость';
 $('#accountPlan').textContent=user ? `${user.plan==='plus'?'Plus':'Бесплатный'} · ${user.used}/${user.limit} сообщений сегодня` : 'Истории ждут тебя';
 $('#logout').hidden=!user;$('#chatSignIn').hidden=!!user;updateAccountView();
}
function message(text,role) {
 const row=document.createElement('div'); row.className='message '+(role==='user'?'user-message':'character-message');
 const avatar=document.createElement('div'); avatar.className='message-avatar'; avatar.textContent=role==='user'?'✦':characters[activeCharacter][0];
 if(role!=='user')avatar.replaceChildren(portrait(activeCharacter));
 const body=document.createElement('div'), name=document.createElement('div'), bubble=document.createElement('div');
 name.className='message-name'; name.textContent=role==='user'?(chatPreferences().username||'Ты'):activeCharacter; bubble.className='bubble'; bubble.textContent=text;
 body.append(name,bubble); row.append(avatar,body); $('#chatBox').append(row); $('#chatBox').scrollTop=$('#chatBox').scrollHeight;
}
function renderChat() {
 $('#chatName').textContent=activeCharacter; $('.chat-heading .card-avatar').replaceChildren(portrait(activeCharacter)); $('#chatBox').replaceChildren();
 const rows=stories.filter(x=>x.character===activeCharacter);
 message(characters[activeCharacter][1],'assistant'); rows.forEach(x=>message(x.content,x.role));
}
async function load() {
 const r=await api('me'); user=r.user; stories=[]; conversations=[]; inboxError='';preferencesBundle={defaults:{...BASE_SETTINGS},chats:{}};
 if(user){const [messages,threads,preferences]=await Promise.all([api('stories'),api('conversations'),api('settings')]);stories=messages.messages;conversations=threads.conversations;preferencesBundle=preferences;}
 account();applyAppearance();renderChat();renderInbox();if(user&&currentChat){notice('История сохраняется в вашем аккаунте.');await ensureConversation(currentChat);}
}
$('.login').onclick=()=>{ if(user){location.hash='account';} else $('#authDialog').showModal(); };
$('#authClose').onclick=()=>$('#authDialog').close();
$('#authMode').onchange=()=>{const register=$('#authMode').value==='register';$('#consentLabel').hidden=!register;$('#authSubmit').textContent=register?'Создать аккаунт':'Войти';$('#password').autocomplete=register?'new-password':'current-password';};
$('#authForm').onsubmit=async e=>{ e.preventDefault();$('#authSubmit').disabled=true;$('#authError').textContent='';try{const mode=$('#authMode').value;await api(mode,{email:$('#email').value,password:$('#password').value,consent:$('#consent').checked});await load();$('#authDialog').close();$('#password').value='';notice('Аккаунт готов. Начнём историю?');}catch(e){$('#authError').textContent=e.message;}finally{$('#authSubmit').disabled=false;} };
$('#logout').onclick=async()=>{try{await api('logout',{});await load();notice('Вы вышли из аккаунта.');}catch(e){notice(e.message);}};
$('#chatForm').onsubmit=async e=>{
 e.preventDefault();if(busy)return;if(!user){$('#authDialog').showModal();return;}
 const text=$('#messageInput').value.trim(); if(!text)return;busy=true;$('#send').disabled=true;notice('Персонаж обдумывает ответ…');
 try{const r=await api('chat',{character:activeCharacter,message:text,note:$('#directorNote').value});stories.push({character:activeCharacter,role:'user',content:text,created:Math.floor(Date.now()/1000)},{character:activeCharacter,role:'assistant',content:r.reply,created:Math.floor(Date.now()/1000)});user=r.user;account();renderChat();$('#messageInput').value='';drafts[activeCharacter]='';$('#messageInput').classList.remove('multiline');notice('История сохранена в вашем аккаунте.');await refreshInbox();}catch(e){notice(e.message);}finally{busy=false;$('#send').disabled=false;}
};
$('#messageInput').addEventListener('input',()=>{$('#messageInput').classList.toggle('multiline', $('#messageInput').value.includes('\n')||$('#messageInput').value.length>70);});
$('#messageInput').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&chatPreferences().enter_send){e.preventDefault();$('#chatForm').requestSubmit();}};

$('#clearChat').onclick=async()=>{if(busy||!user)return;if(!confirm('Удалить переписку с этим персонажем?'))return;try{await api('clear',{character:activeCharacter});stories=stories.filter(x=>x.character!==activeCharacter);renderChat();await refreshInbox();}catch(e){notice(e.message);}};
$('#newChat').onclick=()=>{location.hash='cards';};
function filter(){const q=$('#search').value.toLowerCase(),type=$('.chip.selected').dataset.filter;let visible=0;document.querySelectorAll('.catalog-tile').forEach(c=>{c.classList.toggle('hidden',!c.dataset.name.toLowerCase().includes(q)||(type!=='all'&&c.dataset.type!==type));if(!c.classList.contains('hidden'))visible++;});$('#emptyCatalog').hidden=!!visible;}
$('#search').oninput=filter;document.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{$('.chip.selected').classList.remove('selected');c.classList.add('selected');filter();});
$('.section-head .text-button').onclick=()=>{$('#search').value='';$('.chip.selected').classList.remove('selected');$('.chip').classList.add('selected');filter();};
$('#checkout').onclick=async()=>{try{await api('checkout',{});}catch(e){$('#billingNotice').textContent=e.message;}};
$('#export').onclick=()=>{const text=stories.filter(x=>x.character===activeCharacter).map(x=>`${x.role==='user'?'Ты':activeCharacter}: ${x.content}`).join('\n\n');const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`Люми-${activeCharacter}.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
load().catch(e=>{notice(e.message);inboxError=e.message;renderInbox();});



const worlds={
 'Луна':{genre:'ФЭНТЕЗИ · ЛУННЫЙ ЛЕС',role:'Хранительница древнего леса',description:'За границей знакомых троп лес хранит чужие сны. Луна знает дорогу к ответам — но сначала захочет услышать твою историю.',quote:'«Лес помнит твоё имя»',title:'Там, где спят звёзды'},
 'Марк':{genre:'РОМАНТИКА · ПОСЛЕ ПОЛУНОЧИ',role:'Музыкант с непростым прошлым',description:'Зал опустел, но последняя мелодия всё ещё звучит. Останься ещё на один разговор. Возможно, именно с него начнётся новая песня.',quote:'«Ещё одна песня. Только для тебя»',title:'После последнего сета'},
 'Элиас':{genre:'МИСТИКА · НОЧНОЙ ЭКСПРЕСС',role:'Детектив на краю света',description:'Поезд идёт сквозь дождь. В соседнем купе исчез пассажир, которого никто не помнит. У Элиаса есть вопросы — и свободное место напротив.',quote:'«Совпадения — только начало»',title:'Туманный экспресс'},
 'Кай':{genre:'ПРИКЛЮЧЕНИЯ · ОТКРЫТОЕ МОРЕ',role:'Капитан последнего корабля',description:'За последним маяком карты обрываются. Кай готов поднять паруса — если ты решишься оставить берег и выбрать собственный курс.',quote:'«Дальше — только наш горизонт»',title:'Море без берегов'}
};

const worldNames=Object.keys(worlds), drafts={}, notes={};
let currentChat=null;
document.body.append($('#authDialog'));
function openChat(name){if(busy&&name!==activeCharacter)return;location.hash='chat/'+portraitFiles[name];}
function route(){
 const match=location.hash.match(/^#chat\/(luna|mark|elias|kai)$/);
 const detailMatch=location.hash.match(/^#character\/(luna|mark|elias|kai)$/);
 const detailName=detailMatch&&worldNames.find(n=>portraitFiles[n]===detailMatch[1]);
 const name=match&&worldNames.find(n=>portraitFiles[n]===match[1]);
 if(busy&&name&&name!==activeCharacter){history.replaceState(null,'','#chat/'+portraitFiles[activeCharacter]);return;}
 if(currentChat){drafts[currentChat]=$('#messageInput').value;notes[currentChat]=$('#directorNote').value;}
 const chatting=!!name, inbox=['#chats','#history'].includes(location.hash), detail=!!detailName, catalog=['#cards','#characters','#catalog'].includes(location.hash), profile=location.hash==='#account';
 $('main').hidden=chatting||inbox||detail||profile;$('#accountPage').hidden=!profile;$('main').classList.toggle('catalog-mode',catalog);$('#characterPage').hidden=!detail;$('#catalogNav').hidden=!catalog;document.body.classList.toggle('catalog-open',catalog);$('.sidebar').hidden=chatting;$('#chatPage').hidden=!chatting;$('#inboxPage').hidden=!inbox;document.body.classList.toggle('messenger-open',chatting);document.body.classList.toggle('inbox-open',inbox);
 document.querySelectorAll('.sidebar .nav-item').forEach(a=>a.classList.toggle('active',inbox?a.hash==='#chats':(a.hash==='#characters'&&location.hash==='#cards')||a.hash===location.hash));
 if(profile){document.title='Аккаунт — Люми';window.scrollTo({top:0,behavior:'instant'});updateAccountView();}
 if(detail){document.querySelectorAll('.dossier-card').forEach(card=>{card.hidden=card.querySelector('.open-chat').dataset.name!==detailName;});document.title=detailName+' — карточка персонажа · Люми';window.scrollTo({top:0,behavior:'instant'});}
 if(catalog){document.title='Каталог — Люми';window.scrollTo({top:0,behavior:'instant'});}
 if(inbox){window.scrollTo({top:0,behavior:'instant'});document.title='Чаты — Люми';renderInbox();if(user)refreshInbox().catch(()=>{});}

 if(chatting){
  activeCharacter=name;currentChat=name;
  $('#chatWallpaper').src='/images/'+portraitFiles[name]+'-dossier.png';$('#chatPage').dataset.character=portraitFiles[name];
  $('#messageInput').value=drafts[name]||'';$('#messageInput').classList.toggle('multiline', $('#messageInput').value.includes('\n')||$('#messageInput').value.length>70);$('#directorNote').value=notes[name]||'';
  $('#messageInput').placeholder='Написать '+({'Луна':'Луне','Марк':'Марку','Элиас':'Элиасу','Кай':'Каю'})[name]+'…';$('#chatStoryTitle').textContent=worlds[name].title;
  $('#chatTools').hidden=true;$('#chatOptions').setAttribute('aria-expanded','false');
  applyAppearance();notice(user?'История сохраняется в вашем аккаунте.':'Войдите, чтобы отправлять сообщения и сохранять историю.');renderChat();
  document.title=name+' — переписка · Люми';if(user)ensureConversation(name).catch(e=>notice(e.message));
 }else{currentChat=null;if(!inbox&&!detail&&!catalog&&!profile)document.title='Люми — истории начинаются здесь';}
}
for(const card of document.querySelectorAll('.dossier-card')){
 const name=card.querySelector('.open-chat').dataset.name;
 
 card.querySelector('.feed-genre').textContent=worlds[name].genre;
 const button=card.querySelector('.open-chat');button.setAttribute('aria-label','Начать переписку: '+name);button.onclick=()=>openChat(name);
}
$('#chatBack').onclick=()=>{location.hash='chats';};
$('#chatOptions').onclick=()=>openSettings('chat');
$('#chatSignIn').onclick=()=>$('#authDialog').showModal();
$('#messageInput').addEventListener('input',()=>{drafts[activeCharacter]=$('#messageInput').value;});
$('#directorNote').addEventListener('input',()=>{notes[activeCharacter]=$('#directorNote').value;});
document.querySelectorAll('a[href="#history"]').forEach(a=>{a.href='#chat/'+portraitFiles[activeCharacter];a.onclick=e=>{e.preventDefault();openChat(activeCharacter);};});

async function refreshInbox(){
 if(!user){conversations=[];renderInbox();return;}
 try{conversations=(await api('conversations')).conversations;inboxError='';renderInbox();}
 catch(e){inboxError=e.message;renderInbox();throw e;}
}
async function ensureConversation(name){await api('conversations/start',{character:name});await refreshInbox();}
function relativeTime(seconds){
 if(!seconds)return 'Ранее';const age=Math.max(0,Math.floor(Date.now()/1000)-seconds);
 if(age<60)return 'Сейчас';if(age<3600)return Math.floor(age/60)+' мин';if(age<86400)return Math.floor(age/3600)+' ч';if(age<604800)return Math.floor(age/86400)+' дн';
 return new Date(seconds*1000).toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
}
function conversationRow(item,suggestion=false){
 const name=item.character, row=document.createElement('article');row.className='conversation-row';
 const open=document.createElement('button');open.type='button';open.className='conversation-open';open.setAttribute('aria-label',(suggestion?'Начать переписку: ':'Продолжить переписку: ')+name);open.onclick=()=>openChat(name);
 const avatar=document.createElement('span');avatar.className='conversation-avatar';avatar.append(portrait(name));
 const body=document.createElement('span');body.className='conversation-copy';const title=document.createElement('strong');title.textContent=name;
 const preview=document.createElement('span');preview.className='conversation-preview';preview.textContent=(item.role==='user'?'Вы: ':'')+(item.preview||characters[name][1]);body.append(title,preview);
 const when=document.createElement('time');when.className='conversation-time';when.textContent=suggestion?'Начать':relativeTime(item.updated);
 if(item.updated){when.dateTime=new Date(item.updated*1000).toISOString();when.title=new Date(item.updated*1000).toLocaleString('ru-RU');}
 open.append(avatar,body,when);row.append(open);
 if(!suggestion){const favorite=document.createElement('button');favorite.className='conversation-favorite';favorite.textContent=item.favorite?'♥':'♡';favorite.setAttribute('aria-label',(item.favorite?'Убрать из избранного: ':'В избранное: ')+name);favorite.setAttribute('aria-pressed',String(!!item.favorite));favorite.onclick=async()=>{favorite.disabled=true;try{await api('conversations/favorite',{character:name,favorite:!item.favorite});await refreshInbox();}catch(e){inboxError=e.message;renderInbox();}};row.append(favorite);}
 return row;
}
function renderInbox(){
 const list=$('#conversationList'),suggestions=$('#inboxSuggestions');if(!list)return;
 list.replaceChildren();suggestions.replaceChildren();$('#inboxNotice').textContent=inboxError;
 $('#inboxGuest').hidden=!!user;$('#inboxTabs').hidden=!user;$('#inboxEmpty').hidden=true;
 const query=$('#inboxSearch').value.trim().toLocaleLowerCase('ru-RU');
 const matches=item=>item.character.toLocaleLowerCase('ru-RU').includes(query)||(item.preview||'').toLocaleLowerCase('ru-RU').includes(query)||stories.some(m=>m.character===item.character&&m.content.toLocaleLowerCase('ru-RU').includes(query));
 $('#inboxCount').textContent=user?String(conversations.length).padStart(2,'0'):'';
 $('#inboxSubtitle').textContent=user?'Твои персонажи. Ваши незаконченные истории.':'Все твои переписки — в одном месте.';
 $('#allConversations').setAttribute('aria-pressed',String(inboxFilter==='all'));$('#favoriteConversations').setAttribute('aria-pressed',String(inboxFilter==='favorites'));
 if(!user){worldNames.filter(name=>matches({character:name,preview:characters[name][1]})).forEach(name=>suggestions.append(conversationRow({character:name},true)));return;}
 const rows=conversations.filter(item=>portraitFiles[item.character]&&matches(item)&&(inboxFilter!=='favorites'||item.favorite));
 rows.forEach(item=>list.append(conversationRow(item)));
 if(!rows.length&&!inboxError){$('#inboxEmpty').hidden=false;$('#inboxEmptyTitle').textContent=query?'Ничего не найдено':inboxFilter==='favorites'?'Здесь будут любимые истории':'Пока тихо';$('#inboxEmptyText').textContent=query?'Попробуй другое имя или фразу из переписки.':inboxFilter==='favorites'?'Нажми на сердечко рядом с перепиской, чтобы добавить её сюда.':'Выбери персонажа — здесь появится ваша переписка.';}
}
$('#inboxSearch').oninput=renderInbox;
$('#allConversations').onclick=()=>{inboxFilter='all';renderInbox();};$('#favoriteConversations').onclick=()=>{inboxFilter='favorites';renderInbox();};
$('#inboxLogin').onclick=()=>$('#authDialog').showModal();$('#inboxAccount').onclick=()=>{location.hash='account';};

$('#catalogAccount').onclick=()=>{location.hash='account';};

function applyAppearance(){
 const prefs=chatPreferences(),page=$('#chatPage');
 page.dataset.theme=prefs.theme;page.dataset.wallpaper=prefs.wallpaper;page.dataset.textSize=prefs.text_size;page.classList.toggle('no-message-avatars',!prefs.show_avatars);
}
function updateAccountView(){
 $('#profileName').textContent=user?(preferencesBundle.defaults.username||user.email):'Гость';
 $('#profilePlan').textContent=user?user.email+' · '+(user.plan==='plus'?'Plus':'Бесплатный тариф')+' · '+user.used+'/'+user.limit+' ответов сегодня':'Войди, чтобы сохранять истории и настройки.';
 $('#profileLogin').hidden=!!user;$('#profileLogout').hidden=!user;
}
function settingsTab(tab){
 const main=tab==='main';$('#settingsMain').hidden=!main;$('#settingsAtmosphere').hidden=main;
 $('#settingsMainTab').setAttribute('aria-selected',String(main));$('#settingsAtmosphereTab').setAttribute('aria-selected',String(!main));
 $('#settingsMainTab').tabIndex=main?0:-1;$('#settingsAtmosphereTab').tabIndex=main?-1:0;
}
function fillPreferences(values){document.querySelectorAll('[data-pref]').forEach(input=>{const value=values[input.dataset.pref];if(input.type==='checkbox')input.checked=value;else input.value=value;});}
function readPreferences(){return Object.fromEntries(Array.from(document.querySelectorAll('[data-pref]')).map(input=>[input.dataset.pref,input.type==='checkbox'?input.checked:input.value.trim()]));}
function updateInheritance(){
 if(settingsScope==='account'){$('#settingsInheritanceTitle').textContent='Общие настройки аккаунта';$('#settingsInheritanceText').textContent='Используются во всех переписках. Личные изменения в отдельных чатах сохранятся.';return;}
 const values=readPreferences(),count=Object.keys(values).filter(k=>values[k]!==preferencesBundle.defaults[k]).length;
 $('#settingsInheritanceTitle').textContent=count?'Свои настройки для этой истории':'Используются настройки аккаунта';
 $('#settingsInheritanceText').textContent=count?'Сохраним отличающиеся значения только для чата с '+settingsCharacter+'. Остальные параметры берутся из аккаунта.':'Измени нужные поля, чтобы настроить только эту переписку.';
}
function openSettings(scope){
 settingsScope=scope;settingsCharacter=activeCharacter;settingsTab('main');$('#settingsError').textContent='';
 $('#settingsTitle').textContent=scope==='account'?'Настройки аккаунта':'Настройки чата';$('#settingsScopeLabel').textContent=scope==='account'?'ДЛЯ ВСЕХ ПЕРЕПИСОК':'ТОЛЬКО ЧАТ · '+settingsCharacter.toUpperCase();
 $('#settingsReset').textContent=scope==='account'?'Вернуть стандартные значения':'Вернуть настройки аккаунта';
 $('#settingsUtilities').hidden=scope!=='chat';$('#settingsGuest').hidden=!!user;$('#settingsSave').disabled=!user;
 fillPreferences(scope==='account'?preferencesBundle.defaults:chatPreferences(settingsCharacter));updateInheritance();
 $('#settingsDialog').showModal();if(scope==='chat')$('#chatOptions').setAttribute('aria-expanded','true');$('.settings-scroll').scrollTop=0;$('#settingsMainTab').focus({preventScroll:true});
}
$('#settingsUtilities').append($('#export'),$('#clearChat'));
$('#globalSettingsTrigger').onclick=()=>openSettings('account');
$('#profileLogin').onclick=()=>$('#authDialog').showModal();$('#profileLogout').onclick=()=>$('#logout').click();
$('#settingsLogin').onclick=()=>{$('#settingsDialog').close();$('#authDialog').showModal();};
$('#settingsDialog').addEventListener('close',()=>$('#chatOptions').setAttribute('aria-expanded','false'));
$('#settingsClose').onclick=()=>$('#settingsDialog').close();$('#settingsCancel').onclick=()=>$('#settingsDialog').close();
$('#settingsMainTab').onclick=()=>settingsTab('main');$('#settingsAtmosphereTab').onclick=()=>settingsTab('atmosphere');
for(const tab of [$('#settingsMainTab'),$('#settingsAtmosphereTab')])tab.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const main=tab.id!=='settingsMainTab';settingsTab(main?'main':'atmosphere');(main?$('#settingsMainTab'):$('#settingsAtmosphereTab')).focus();}};
$('#settingsReset').onclick=()=>{fillPreferences(settingsScope==='account'?BASE_SETTINGS:preferencesBundle.defaults);updateInheritance();$('#settingsError').textContent='Нажми «Сохранить», чтобы применить сброс.';};
$('#settingsForm').addEventListener('input',updateInheritance);$('#settingsForm').addEventListener('change',updateInheritance);
$('#settingsForm').onsubmit=async event=>{
 event.preventDefault();if(!user)return;$('#settingsSave').disabled=true;$('#settingsError').textContent='';
 try{let values=readPreferences();if(settingsScope==='chat')values=Object.fromEntries(Object.entries(values).filter(([key,value])=>value!==preferencesBundle.defaults[key]));
 preferencesBundle=await api('settings',{scope:settingsScope,character:settingsCharacter,values});applyAppearance();renderChat();updateAccountView();$('#settingsDialog').close();notice('Настройки сохранены. Профиль и стиль применятся со следующего ответа.');if(settingsScope==='account')$('#accountStatus').textContent='Общие настройки сохранены.';
 }catch(error){$('#settingsError').textContent=error.message;}finally{$('#settingsSave').disabled=!user;}
};

window.addEventListener('hashchange',route);route();
