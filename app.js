
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const campuses=['ISBM Pune','North Campus','City Campus'];
const mealTimes=['1:00 PM','8:30 PM'], arrival=['1:05 PM','8:35 PM'], slots=['Lunch','Dinner'];
const menu=[
  ['Paneer Rice Bowl','The Bowl Co.',4.8,1,1,0,'Cubes of paneer in a creamy tomato gravy with coriander and fluffy jeera rice.'],
  ['Chicken Biryani','Dum House',4.7,0,1,1,'Slow-cooked chicken, saffron rice, fried onions and fresh mint. Served with raita.'],
  ['Homestyle Veg Thali','Ghar Ki Rasoi',4.6,1,0,0,'Dal tadka, seasonal sabzi, phulkas, rice, salad and a little pickle.'],
  ['Paneer Tikka Wrap','Roll Express',4.5,1,1,1,'Charred paneer, crunchy onions and mint chutney wrapped in a toasted paratha.'],
  ['Rajma Chawal','Ghar Ki Rasoi',4.7,1,1,0,'Red kidney beans simmered in a gently spiced onion gravy with white rice.'],
  ['Chilli Chicken Noodles','Wok Station',4.5,0,1,1,'Wok-tossed Hakka noodles with chilli chicken, peppers and spring onions.'],
  ['Butter Chicken & Naan','Dum House',4.8,0,1,0,'Tender chicken in a velvety tomato and butter gravy with two naan.'],
  ['Veg Pulao & Raita','The Bowl Co.',4.4,1,0,0,'Fragrant basmati rice with vegetables, cashews and a side of cucumber raita.'],
  ['Chole Bhature','Punjab Junction',4.6,1,0,1,'Masala chickpeas with two golden bhature, pickled onions and lime.']
].map(([name,kitchen,stars,veg,protein,spicy,desc],id)=>({id,name,kitchen,stars,veg,protein,spicy,desc}));
const slotItems=[[2,4,1,3,7,0,8,6],[0,1,2,3,4,5,6,7]];
const allKitchens=Array.from(new Set(menu.map(m=>m.kitchen)));
const key='messmode.v3', blank=()=>({campus:0,plan:false,left:0,orders:[],saved:[],log:[],cart:null,slot:1,serial:1,since:0});
let s=blank();
try {s={...s,...JSON.parse(localStorage.getItem(key)||'{}')}}catch{}
let tab='explore', filters=new Set(), search='',sort='Popular',modal='',selected=null, rating=0,genie={},timeout,detailFrom='',partner='kitchen',kitchenId=0;
const panel=$('#panel');
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
const dayLabel=(d,full=false)=>!d?'No open date':d===today()&&!full?'Today':new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',weekday:'short',timeZone:'Asia/Kolkata'});
function dateAfter(n,date=today()){
  let d=new Date(date+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10)
}
const dow=d=>new Date(d+'T12:00:00Z').getUTCDay();
const sanitize=t=>String(t??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const pic=(m,c='')=>`<img src="art/${m.id}.webp" alt="${m.name}" class="${c}">`;
const diet=m=>`<span class="diet ${m.veg?'':'non'}" aria-label="${m.veg?'Vegetarian':'Non-vegetarian'}" role="img"></span>`;
const stars=m=>`<span class="rating">${icon('star',14)}${m.stars.toFixed(1)}</span>`;
const button=(act,txt,cls='cta',ex='')=>`<button type="button" class="${cls}" data-act="${act}" ${ex}>${txt}</button>`;
const tag=(iconName,label)=>`<span class="tag">${icon(iconName,16)}${label}</span>`;
const sub=(text)=>`<p class="sub">${text}</p>`;
const saved=id=>s.saved.includes(id), pending=()=>s.orders.filter(o=>o.stage<3).sort((a,b)=>a.date.localeCompare(b.date)||a.slot-b.slot);
const booked=(date,slot)=>s.orders.find(o=>o.date===date&&o.slot===slot);
const availableDate=(slot)=>{for(let i=0;i<30;i++)if(!booked(dateAfter(i),slot))return dateAfter(i)};
function persist(){try{localStorage.setItem(key,JSON.stringify(s))}catch{}}
function toast(msg){let t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(timeout);timeout=setTimeout(()=>t.classList.remove('show'),3000)}
function close(){panel.close();modal='';document.body.classList.remove('locked');}
function show(id,title,content,back='',cls=''){
  modal=id;
  panel.className=cls;
  panel.innerHTML=`<div class="head">${back?button(back,icon('back'),'round','aria-label="Back"'):''}<h2 id="modalTitle">${title}</h2>${button('close',icon('x',21),'round','aria-label="Close"')}</div><div class="inner">${content}</div>`;
  if(!panel.open)panel.showModal();
  document.body.classList.add('locked');panel.scrollTop=0;
  panel.querySelector('.round:last-child')?.focus({preventScroll:true});
}
panel.oncancel=e=>{e.preventDefault();close()};
panel.onclick=e=>{if(e.target===panel){let r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}};
// A local simulator for the Food MCP discovery, menu, cart and tracking workflow.
// There are no external calls or customer credentials.
function callTool({name,arguments:a={}}){
  let result,label;
  switch(name){
    case 'get_addresses':result={addresses:[{id:s.campus+1,addressCategory:'Campus',name:campuses[s.campus]+' · Main Gate'}]};label=result.addresses[0].name;break;
    case 'search_restaurants':{
      const items=slotItems[a.slot].map(id=>menu[id]);
      const restaurants=allKitchens.map((name,i)=>({id:i+1,name,availabilityStatus:'OPEN'})).filter(k=>items.some(m=>m.kitchen===k.name&&(!a.query||matches(m,a.query))));
      result={restaurants};label=restaurants.length+' kitchens · '+slots[a.slot];break}
    case 'get_restaurant_menu':{
      let k=allKitchens[a.restaurantId-1];
      const items=slotItems[a.slot].map(id=>menu[id]).filter(m=>m.kitchen===k);
      result={categories:[{items}]};label=`${k} · ${items.length} meal${items.length===1?'':'s'}`;break}
    case 'update_food_cart':s.cart={id:a.items[0].itemId,slot:a.slot,date:a.date};result=s.cart;label=menu[s.cart.id].name;break;
    case 'get_food_cart':result=s.cart;label=s.cart?'1 meal · ₹0 extra':'Empty';break;
    case 'flush_food_cart':s.cart=null;result={};label='Cleared';break;
    case 'place_food_order':{
      const o={...a.item,code:s.serial++,campus:s.campus,stage:0,rating:0};
      o.otp=String(1000+(3271+(o.code-1)*2713)%9000);
      s.orders.unshift(o);s.left--;s.cart=null;result=o;label=`#${100+o.code} · 1 credit`;break}
    case 'track_food_order':result=s.orders.find(o=>o.code===a.orderId);label=statuses[result.stage];break;
    default:throw new Error('Unknown tool');
  }
  s.log.unshift({name,label});s.log=s.log.slice(0,60);persist();return {structuredContent:result};
}
function tool(name,args){return callTool({name,arguments:args}).structuredContent}
function discover(slot,q=''){
  const addressId=tool('get_addresses').addresses[0].id;
  const {restaurants}=tool('search_restaurants',{addressId,query:q,slot});
  const dishes=restaurants.flatMap(r=>tool('get_restaurant_menu',{addressId,restaurantId:r.id,slot}).categories[0].items);
  return dishes.filter(m=>matches(m,q)).sort((a,b)=>slotItems[slot].indexOf(a.id)-slotItems[slot].indexOf(b.id));
}
function matches(m,q){return (m.name+' '+m.kitchen+' '+m.desc).toLowerCase().includes(q.toLowerCase().trim())}
function header(){
  $('#bar').innerHTML=`<div class="wrap top">
  ${button('go-explore','<img src="art/mark.svg" alt="Swiggy"><b>Mess Mode</b>','brand')}
  ${button('campus',`${icon('pin',18)}<span>${campuses[s.campus]}</span>${icon('down',16)}`,'location')}
  <nav>${[['explore','compass','Explore'],['plan','calendar','My Plan'],['drops','bag','Gate Drops']].map(([id,i,t])=>button('go-'+id,`${icon(i,20)}${t}${id==='drops'&&pending().length?`<i>${pending().length}</i>`:''}`,tab===id?'active':'',tab===id?'aria-current="page"':'')).join('')}</nav>
  ${button('genie',icon('magic',20)+'<span>Meal Genie</span>','ai','aria-label="Meal Genie"')}
  ${button('profile','<img src="art/aarav.svg" alt="Aarav">','avatar','aria-label="Profile and demo tools"')}</div>`;
}
function hero(){
  let active=s.plan&&s.left;
  return `<section class="hero">
    <img class="scene" alt="A Swiggy rider arriving at the college gate" src="art/campus.webp">
    <div class="heroCopy">
    <h1>${active?`<em>${s.left} of 15</em> meals left.<br>What's cooking?`:`Skip the mess.<br><em>Eat what you love.</em>`}</h1>
    <p>${active?`Main Gate pickup <span>•</span> No extra fees`:`15 meals for <strong>₹1,199</strong> <span>•</span> Zero delivery fees`}</p>
    <div class="actions">${button(active?'go-plan':'join',active?'View my plan':s.plan?'Renew plan':'Get meal plan')}${button('how',icon('play',21)+'How it works','watch')}</div>
    </div>
  </section>`;
}
function render(){
  header();
  $('#main').innerHTML=tab==='explore'?`${hero()}<section class="menu"><div class="between menuhead"><h2>Today’s menu</h2>
  <div class="switch">${slots.map((n,i)=>button('slot-'+i,`${icon(i?'moon':'sun',18)}${n} <span>·</span> ${mealTimes[i]}`,s.slot===i?'on':'',`aria-pressed="${s.slot===i}"`)).join('')}</div></div>
  <div class="tools"><div class="chips" id="chips"></div><label class="search">${icon('glass',19)}<input type="search" placeholder="Search meals or kitchens" aria-label="Search meals or kitchens" id="search" value="${sanitize(search)}"></label></div>
  <div id="booked"></div><div class="grid" id="grid"></div></section>`:tab==='plan'?planPage():dropsPage();
  if(tab==='explore')updateMenu();
  $('#foot').innerHTML=`<div class="footerline"><span>Swiggy Food for Thought 2.0 · Student prototype</span><div>${button('partner','Partner views','text')}${button('activity','MCP demo','text')}${button('reset','Reset demo','text')}</div></div><p>All menus, payments and deliveries are simulated. Your demo stays in this browser.</p>`;
  persist();
}
function navigate(t){close();tab=t;render();window.scrollTo(0,0)}
function updateMenu(){
  let options=[['filter',icon('filter',17)+'Filters'],['veg',diet({veg:true})+'Veg only'],['protein',icon('bolt',17)+'High protein'],['top',icon('star',16)+'4.5+ rating'],['spicy',icon('flame',18)+'Spicy'],['saved',icon('heart',17)+'Saved']];
  $('#chips').innerHTML=options.map(([id,label])=>button('chip-'+id,label,'chip '+(filters.has(id)||id==='filter'&&(sort!=='Popular'||filters.has('non'))?'chosen':''),`aria-pressed="${filters.has(id)}"`)).join('');
  const d=booked(today(),s.slot);
  $('#booked').innerHTML=d?`<div class="notice between"><span>${slots[s.slot]} ${d.stage===3?'collected':'booked'} · ${menu[d.id].name}<br><small>New selections are for ${dayLabel(availableDate(s.slot),true)}.</small></span>${button('track-'+d.code,'View drop','text')}</div>`:'';
  const predicates={non:m=>!m.veg,veg:m=>m.veg,protein:m=>m.protein,top:m=>m.stars>=4.5,spicy:m=>m.spicy,saved:m=>saved(m.id)};
  const meals=slotItems[s.slot].map(id=>menu[id]).filter(m=>[...filters].every(k=>predicates[k](m))&&matches(m,search));
  if(sort==='Rating')meals.sort((a,b)=>b.stars-a.stars);
  if(sort==='Name')meals.sort((a,b)=>a.name.localeCompare(b.name));
  $('#grid').innerHTML=meals.map(card).join('')||`<div class="empty full">${icon('glass',32)}<h3>${filters.has('saved')&&!s.saved.length?'No saved meals yet':'No meals match'}</h3><p>${filters.has('saved')&&!s.saved.length?'Tap the heart on a meal to keep it here.':'Try another meal window, kitchen or filter.'}</p>${button('clear','Clear search & filters','secondary')}</div>`;
}
function card(m){
  return `<article class="food">
    <div class="photo">${pic(m)}${button('save-'+m.id,icon('heart',21),'love '+(saved(m.id)?'liked':''),`aria-label="${saved(m.id)?'Unsave':'Save'} ${m.name}" aria-pressed="${saved(m.id)}"`)}</div>
    <div class="foodBody"><div class="between name"><h3>${diet(m)}${button('meal-'+m.id,m.name,'mealOpen')}</h3>${stars(m)}</div>
    <p>${m.kitchen}</p><div class="between price"><strong>1 meal</strong>${button('meal-'+m.id,'Select','choose',`aria-label="Select ${m.name}"`)}</div></div></article>`
}
function applyFilter(){
  let f=$$('input[name="diet"]:checked')[0].value;
  filters=new Set($$('input[name="pref"]:checked').map(el=>el.value));if(f)filters.add(f);
  sort=$('input[name="sort"]:checked').value;close();updateMenu()
}
function filterPanel(){
  function opt(n,v,t,sel,multi=false){return `<label class="option"><input name="${n}" type="${multi?'checkbox':'radio'}" value="${v}" ${sel?'checked':''}>${t}</label>`}
  show('filters','Filters',`<h3>Food preference</h3><div class="checks">
  ${opt('diet','','All meals',!filters.has('veg')&&!filters.has('non'))}
  ${opt('diet','veg','Vegetarian',filters.has('veg'))}${opt('diet','non','Non-vegetarian',filters.has('non'))}</div>
  <h3>Show only</h3><div class="checks">${['High protein','4.5+ rating','Spicy','Saved'].map((t,i)=>{const v=['protein','top','spicy','saved'][i];return opt('pref',v,t,filters.has(v),true)}).join('')}</div>
  <h3>Sort by</h3><div class="checks">${['Popular','Rating','Name'].map(v=>opt('sort',v,v,sort===v)).join('')}</div>
  <div class="actions">${button('clear','Reset','secondary')}${button('apply','Show meals','cta grow')}</div>`)
}


function planTile(active=false){
  return `<div class="pass"><div class="between"><b>${icon('cap',21)} Student plan</b><small>${active?'Active':'30 days'}</small></div>
  <div class="between passmain"><strong>${active?s.left+' of 15':'15 meals'}</strong><b>${active?'meals left':'₹1,199'}</b></div>
  ${active?`<div class="meter"><i style="width:${(s.left/15*100)}%"></i></div><div class="between"><span>${15-s.left} redeemed</span><span>Valid through ${dayLabel(dateAfter(29,s.since),true)}</span></div>`:
  '<p>About ₹80 per meal, including delivery</p>'}</div>`
}
function line(i,title,desc){return `<div class="line"><span>${icon(i,22)}</span><div><h3>${title}</h3><p>${desc}</p></div></div>`}
function benefits(){return `<div class="lines">${line('calendar','Pick lunch or dinner','Use a credit only when you want a meal. Choose 1:00 PM or 8:30 PM.')}${line('people','Share the ride, skip the fees','One rider brings several orders from the same kitchen. There’s no extra delivery or platform fee.')}${line('pin','Collect at Main Gate','Show your pickup code to the rider within the 20-minute Gate Drop window.')}</div>`}
function onboard(){
  if(s.plan&&s.left){navigate('plan');return}
  show('join',s.plan?'Renew your plan':'Get your meal plan',`${planTile()}${benefits()}
  ${button(s.plan?'activate':'verify',s.plan?'Renew demo plan · ₹1,199':'Verify college email','cta wide')}
  <p class="fine center">Student prototype · No real charge or email</p>`,selected?'return-detail':'')
}
function verify(){
  show('verify','Verify student status',`<div class="notice">${icon('cap',22)} ${campuses[s.campus]} · Hostel B</div>
  ${sub('Try the verification flow with Aarav’s sample college email. No email will be sent.')}
  <form id="verifyForm"><label class="field">College email<input type="email" autocomplete="off" required id="mail" value="aarav@campus.ac.in" maxlength="110" placeholder="student@campus.ac.in"></label>
  <div class="error" role="alert"></div><button class="cta wide" type="submit">Get demo code</button></form>`,'join-again');
}
function verifyCode(){
  show('verifycode','Enter verification code',`${sub('Use the sample code below to confirm your college email.')}<div class="notice between">Demo code <b>5826</b>${button('fill-verification','Use code','text')}</div>
  <form id="codeForm"><label class="field">4-digit code<input id="vcode" placeholder="0000" class="otpinput" inputmode="numeric" maxlength="4" required autocomplete="off"></label><div class="error" role="alert"></div>
  <button class="cta wide">Verify code</button></form>`,'verify')
}
function verified(){
  show('verified','Student verified',`${tag('done','College email verified')}${planTile()}${bill([['15 meal credits','₹1,199'],['Delivery & platform fees','₹0'],['Demo total','₹1,199']])}${button('activate','Activate demo plan · ₹1,199','cta wide')}<p class="fine center">Simulated payment. No money will be taken.</p>`,'verify')
}
function activate(){
  if(!s.plan||!s.left){s.plan=true;s.left=15;s.since=today();persist()}
  render();
  show('success','You’re all set!',`${planTile(true)}${sub(selected?'Your meal is ready to review. Confirm it to use your first credit.':'You can pick a meal yourself or tell Meal Genie what you’re craving.')}
  ${selected?button('return-detail','Review my meal','cta wide'):genie.resume?button('genie-back','Review my week','cta wide purple'):button('genie',icon('magic')+'Ask Meal Genie','cta wide purple')}
  ${button('browse','Browse menu','secondary wide')}`)
}
function how(){
  show('how','How Mess Mode works',`<img class="miniScene" src="art/campus.webp" alt="Rider at Main Gate">${line('cap','Join with your college email','Get 15 meals for ₹1,199 over 30 days. That’s about ₹80 per meal.')}${line('magic','Choose a meal or plan the week','Meal Genie matches your budget, food preferences and class schedule.')}${line('rider','Meet one rider at Main Gate','Nearby orders travel together. Show your personal OTP at 1 PM or 8:30 PM and rate your meal.')}
  ${button('video',icon('play')+'Watch walkthrough','secondary wide')}${button(s.plan?'genie':'join',s.plan?'Ask Meal Genie':'Get meal plan','cta wide')}`)
}
function bill(rows){return `<div class="bill">${rows.map(r=>`<div class="between"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>`}
function planPage(){
  const has=s.plan&&s.left;
  return `<section class="page"><h1>My Plan</h1><div class="split"><div class="block">${planTile(s.plan)}
  ${has?`<h3>Make the week easier</h3>${sub('Pick the days you’ll be on campus. Meal Genie can plan around your classes.')}
  ${button('weekly',icon('magic')+'Plan my week','cta wide purple')}
  ${button('browse','Choose a meal','secondary wide')}`:`${s.plan?sub('You’ve used your last credit. Renew to book more meals.'):''}${button('join',s.plan?'Renew meal plan':'Get meal plan','cta wide')}`}
  </div><div class="block"><h2>${has?'Your schedule':'What’s included'}</h2>${has?pending().map(orderRow).join('')||sub('No meals booked yet. Book your first Gate Drop from the menu.'):benefits()}${has?button('go-drops','View all Gate Drops','text'):''}</div></div>
  ${s.plan?`<div class="notice">${icon('cap',21)} Aarav · Verified student · ${campuses[s.campus]} · Hostel B</div>`:''}</section>`
}
function mealDetail(id,from='menu',date=availableDate(s.slot),slot=s.slot){
  if(!date || (s.plan && s.left && date>dateAfter(29,s.since))){
    return show('full','No available window',sub('You’ve already booked every available '+slots[slot].toLowerCase()+' in this plan. Choose a different meal window.')+button('go-plan','View My Plan','cta wide'))
  }
  selected={id,slot,date};detailFrom=from;
  const m=menu[id], active=s.plan&&s.left;
  if(active){tool('update_food_cart',{restaurantId:allKitchens.indexOf(m.kitchen)+1,items:[{itemId:id,quantity:1}],date,slot});tool('get_food_cart')}
  show('meal',active?'Review your meal':'Meal details',`
    <img class="mealPic" src="art/${id}.webp" alt="${m.name}">
    <div class="between name"><h3>${diet(m)}${m.name}</h3>${stars(m)}</div>${sub(m.kitchen+' · '+(m.veg?'Veg':'Non-veg'))}
    <p class="desc">${m.desc}</p><div class="notice">${icon('pin')}<div>${date!==today()?'<b>Next available drop</b><br>':''}<b>${campuses[s.campus]} · Main Gate</b><br>${dayLabel(date)} · ${slots[slot]} at ${mealTimes[slot]}</div></div>
    ${active?bill([['Meal credit',`1 of ${s.left} available`],['Delivery & platform fees','₹0'],['Pay now','₹0']]):sub('Included in the 15-meal plan. About ₹80 per meal with no additional fees.')}
    ${button(active?'confirm':'join-again',active?'Confirm Gate Drop · 1 meal':s.plan?'Renew to book':'Get plan to book','cta wide')}${active?'<p class="fine center">Demo order · No real food will be ordered</p>':''}
  `,from==='genie'?'genie-back':from==='saved'?'favourites':'')
}
const statuses=['Preparing your meal','On the way','At Main Gate','Collected'];
function bookMany(items){
  if(!s.plan||s.left<items.length||!items.length)return false;
  let unique=new Set(items.map(i=>i.date+'-'+i.slot));
  if(unique.size!==items.length||items.some(i=>booked(i.date,i.slot)||i.date<today()||i.date>dateAfter(29,s.since)||!slotItems[i.slot].includes(i.id)))return false;
  return items.map(item=>{
    if(!s.cart||s.cart.id!==item.id||s.cart.date!==item.date||s.cart.slot!==item.slot){
      tool('update_food_cart',{restaurantId:allKitchens.indexOf(menu[item.id].kitchen)+1,items:[{itemId:item.id,quantity:1}],slot:item.slot,date:item.date});tool('get_food_cart')
    }
    return tool('place_food_order',{item:s.cart})
  })
}
function confirmMeal(){
  if(!selected||modal!=='meal')return;
  const orders=bookMany([selected]);
  if(!orders){show('conflict','Choose another drop',sub('That window is already booked or outside your plan. Check your schedule to find another slot.')+button('go-plan','My Plan','cta wide'));return}
  selected=null;render();track(orders[0].code,true)
}
function orderRow(o){let m=menu[o.id];return `<div class="order">${pic(m)}<div><strong>${m.name}</strong><p>${dayLabel(o.date)} · ${mealTimes[o.slot]}</p><small>${o.stage===3&&o.rating?'Rated '+o.rating+'/5':statuses[o.stage]}</small></div>${button('track-'+o.code,o.stage===3?(o.rating?'View':'Rate'):'Track','secondary mini')}</div>`}
function dropsPage(){
  const done=s.orders.filter(o=>o.stage===3),up=pending();
  return `<section class="page"><h1>Gate Drops</h1>${s.orders.length?`<div class="split"><div class="block"><h2>Upcoming</h2>${up.map(orderRow).join('')||sub('No upcoming meals. Pick another meal when you’re ready.')}${button('browse','Browse meals','secondary wide')}</div><div class="block"><h2>Collected</h2>${done.map(orderRow).join('')||sub('Meals you’ve picked up will appear here.')}</div></div>`:`<div class="empty"><img class="miniScene" src="art/campus.webp" alt="Rider coming to campus"><h2>Your first Gate Drop awaits</h2>${sub('Book a meal to track the shared ride and get your pickup code here.')}${button('browse','Explore meals')}</div>`}</section>`
}
function progress(o){return `<div class="progress">${['Preparing','On the way','At gate','Collected'].map((t,i)=>`<div class="${i<=o.stage?'reached':''}"><b>${icon(i<o.stage?'yes':['fork','rider','pin','bag'][i],18)}</b><span>${t}</span></div>`).join('')}</div>`}
function track(code,just=false){
  let o=tool('track_food_order',{orderId:code}),m=menu[o.id];
  const complete=o.stage===3,atGate=o.stage===2;
  rating=o.rating;
  show('track',just?'Gate Drop confirmed!':statuses[o.stage],`
  ${just?`<div class="success">${icon('done')} 1 credit used · ${s.left} meals left</div>`:''}
  <div class="order">${pic(m)}<div><strong>${m.name}</strong><p>${m.kitchen} · #${o.code+100}</p></div></div>
  ${progress(o)}
  <div class="notice">${icon('pin',24)}<div><b>${campuses[o.campus]} · Main Gate</b><br>${dayLabel(o.date)} · ${slots[o.slot]} at ${mealTimes[o.slot]}</div></div>
  ${complete?o.rating?`<h3>Thanks for rating your meal!</h3>${starSummary(o.rating)}${button('browse','Back to menu','cta wide')}`:ratingBox(o):`
    ${atGate?`<h3>Your rider is here!</h3>${sub('Ravi reached Main Gate at '+arrival[o.slot]+'. Show this code to collect your meal.')}`:
    line('people','4 meals, 1 rider',o.stage===0?'Three more students ordered from '+m.kitchen.replace(/\.$/,'')+'. Ravi will reach the gate at '+arrival[o.slot]+'.':'Ravi has picked up all four bags. Expected at Main Gate at '+arrival[o.slot]+'.')}
    <div class="otp"><span>Pickup OTP</span><strong>${o.otp}</strong></div>
    ${button((atGate?'pickup-':'advance-')+code,['Simulate pickup by rider','Simulate arrival at gate','Verify pickup OTP'][o.stage],'cta wide')}
    <p class="fine center">Demo time · Advance the delivery at your own pace.</p>`}`)
}
function starSummary(n){return `<div class="stars">${[1,2,3,4,5].map(i=>`<span class="${i<=n?'gold':''}">${icon('star',30)}</span>`).join('')}</div>`}
function ratingBox(o){return `<h3>How was your meal?</h3><div class="stars">${[1,2,3,4,5].map(i=>button('star-'+i,icon('star',34),'',`aria-label="${i} stars" aria-pressed="false"`)).join('')}</div>${button('rate-'+o.code,'Submit rating','cta wide','disabled')}${button('go-drops','Maybe later','text wide')}`}
function pickup(code){
  let o=s.orders.find(o=>o.code===code);
  if(o.stage!==2)return track(code);
  show('pickup','Collect your meal',`${tag('rider','Delivery partner view')}${sub('As Ravi, enter the code shown by Aarav at Main Gate to hand over the right bag.')}<div class="notice between"><span>Student’s demo OTP</span><b>${o.otp}</b></div>
  <form id="pickupForm" data-code="${code}"><label class="field">Pickup OTP<input class="otpinput" id="otp" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="0000" required></label><div class="error" role="alert"></div><button class="cta wide">Verify & hand over</button></form>`,'track-'+code)
}


function openGenie(week=false,restore=false){
  selected=null;
  if(!restore)genie={q:'',slot:s.slot,diet:'all',budget:90,days:[0,1,2,3,4],week,results:null};
  const g=genie;
  show('genie',icon('magic',24)+'Meal Genie',`
  <div class="switch mode">${button('genie','Find a meal',!g.week?'on':'')}${button('weekly','Plan my week',g.week?'on':'')}</div>
  ${g.week?`${sub('Choose the days you need a meal, then set your pickup window around class.')}
    <div class="days">${Array.from({length:7},(_,i)=>{let date=dateAfter(i);return button('day-'+i,`<span>${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][dow(date)]}</span><b>${Number(date.slice(-2))}</b>`,g.days.includes(i)?'on':'',`aria-pressed="${g.days.includes(i)}"`)}).join('')}</div>`:
    `${sub('Tell me your budget, food preference and pickup time.')}
    <form id="genieForm"><label class="ask"><input id="prompt" maxlength="160" placeholder="Veg under ₹90, dinner by 8:30" aria-label="Tell Meal Genie" value="${sanitize(g.q)}"><button aria-label="Find my meals">${icon('magic',20)}</button></label></form>
    <div class="examples">${['Veg under ₹90, dinner by 8:30','High protein lunch','Spicy non-veg'].map((t,i)=>button('example-'+i,t,'chip')).join('')}</div>`}
  <div class="inputs"><label class="field">Preference<select id="gdiet">${[['all','Any'],['veg','Veg'],['non','Non-veg']].map(([v,t])=>`<option value="${v}" ${g.diet===v?'selected':''}>${t}</option>`).join('')}</select></label>
  <label class="field">Budget (₹/meal)<input type="number" min="1" max="9999" id="gbudget" value="${g.budget}" inputmode="numeric"></label></div>
  <label class="field">Gate Drop<select id="gslot"><option value="0" ${!g.slot?'selected':''}>Lunch · 1:00 PM</option><option value="1" ${g.slot?'selected':''}>Dinner · 8:30 PM</option></select></label>
  ${button('recommend',icon('magic',19)+(g.week?'Build my week':'Find meals'),'cta purple wide')}
  <div id="results" aria-live="polite"></div><p class="fine center">Simulated Meal Genie · Sample Swiggy Food MCP data</p>`,
  '','genie')
  if(restore&&g.results)paintResults()
}
function captureGenie(){genie.diet=$('#gdiet').value;genie.budget=Number($('#gbudget').value);genie.slot=Number($('#gslot').value);genie.q=$('#prompt')?.value.trim()||''}
function recommend(){
  captureGenie();let g=genie;
  const q=g.q.toLowerCase().replace(/non[- ]?veg(?:etarian)?/g,'nonveg');
  const limit=q.match(/(?:under|below|within|at most|up to|less than|budget(?: of)?|₹|rs\.?|max)\s*₹?\s*(\d{1,5})(?![:\d])|(\d{2,4})\s*(?:rupees|rs\b|₹)/i);
  if(limit)g.budget=Number(limit[1]||limit[2]);
  if(/\bnonveg\b/.test(q))g.diet='non';else if(/\bveg(etarian)?\b|no meat/.test(q))g.diet='veg';
  if(/dinner|8[.:]30|8\s*pm|night|evening/.test(q))g.slot=1;else if(/lunch|noon|1[.:]00|1\s*pm/.test(q))g.slot=0;
  $('#gdiet').value=g.diet;$('#gbudget').value=g.budget;$('#gslot').value=g.slot;
  const wantsSpicy=q.includes('spicy'),mild=/mild|not spicy|no spice|non[- ]?spicy/.test(q);
  let query=(q.match(/\b(paneer|wrap|thali|chicken|biryani|pulao|rajma|noodles|chole|bhature|naan|rice|dal|roti|pizza|dosa|burger|pasta|sandwich)\b/)||[''])[0];
  if(query==='roti')query='phulka';
  let meals=discover(g.slot,query).filter(m=>(g.diet==='all'||!!m.veg===(g.diet==='veg'))&&(!q.includes('protein')||m.protein)&&(mild?!m.spicy:!wantsSpicy||m.spicy));
  g.problem='';
  const by=q.match(/(?:by|before|at)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/);
  if(by){let h=Number(by[1]),min=Number(by[2]||0);if(h<12&&by[3]!=='am')h+=12;if(h*60+min<(g.slot?1230:780))g.problem='That time is before the selected Gate Drop. Try 1:00 PM for lunch or 8:30 PM for dinner.'}
  if(/allerg|gluten|vegan|jain|dairy.free|lactose|nut.free/.test(q))g.problem='These sample kitchens don’t have verified ingredient details for that request. Try a veg or non-veg search.';
  if(g.budget<1199/15)g.problem='The plan works out to ₹79.93 per meal. Try a budget of ₹80 or more.';
  if(!g.budget||g.budget>9999)g.problem='Choose a budget from ₹1 to ₹9,999.';
  if(g.week&&!g.days.length)g.problem='Select at least one day for your plan.';
  if(!meals.length&&!g.problem)g.problem='No matches in this window. Try a different dish or preference.';
  if(g.week){
    g.available=meals;
    g.results=g.days.slice().sort((a,b)=>a-b).map(i=>dateAfter(i)).filter(d=>!booked(d,g.slot)).map((date,i)=>({date,id:meals[i%meals.length]?.id,slot:g.slot}));
    if(!g.results.length&&!g.problem)g.problem='These windows are already booked. Choose other days or switch the meal time.'
  }else g.results=meals.slice(0,3).map(m=>({id:m.id,date:availableDate(g.slot),slot:g.slot}));
  paintResults()
}
function paintResults(){
  let g=genie,el=$('#results'),n=g.results.length;
  el.innerHTML=g.problem?`<div class="notice">${sanitize(g.problem)}</div>`:`<div class="between"><h3>${g.week?'Your week':n+' meal'+(n===1?'':'s')+' for you'}</h3><b>${mealTimes[g.slot]}</b></div>
  ${sub((g.week?`${n} credits`:`${dayLabel(g.results[0].date)} · About ₹80 each`)+` · ${['Any diet','Veg','Non-veg'][['all','veg','non'].indexOf(g.diet)]}`)}
  ${g.week&&n<g.days.length?'<p class="fine">Already booked windows were skipped.</p>':''}
  ${g.results.map((r,i)=>{let m=menu[r.id];return `<div class="order">${pic(m)}<div>${g.week?`<small>${dayLabel(r.date,true)}</small>`:''}<strong>${m.name}</strong><p>${m.kitchen}</p></div>${g.week?button('swap-'+i,icon('rotate',17),'round',`aria-label="Swap ${m.name}"`):button('pick-'+i,'Select','choose mini')}</div>`}).join('')}
  ${g.week?(!s.plan||!s.left?button('join','Get a meal plan','cta wide'):s.left<n?sub(`You have ${s.left} credits left. Please select fewer days.`):button('book-week',`Confirm ${n} meal${n===1?'':'s'} · ₹0 extra`,'cta wide purple')):''}`;
  el.scrollIntoView({behavior:'smooth',block:'nearest'})
}
function profile(){show('profile','Student profile',`<div class="order"><img src="art/aarav.svg" alt="Aarav"><div><h3>Aarav</h3><p>Second year · Hostel B · ${campuses[s.campus]}</p></div></div>
  ${sub(s.plan?'Student verified · '+s.left+' meal credits remaining':'Demo profile · Try the student plan to get started.')}
  <div class="list">${[['go-plan','calendar','My Plan'],['favourites','heart','Saved meals'],['partner','people','Partner views'],['activity','bolt','Swiggy MCP simulation'],['video','play','Watch walkthrough'],['reset','rotate','Reset demo']].map(([a,i,t])=>button(a,icon(i)+t,'rowbtn')).join('')}</div>`)}
function favourites(){
  show('saved','Saved meals',s.saved.map(id=>{let m=menu[id];return `<div class="order">${pic(m)}<div><strong>${m.name}</strong><p>${m.kitchen}</p></div>${button('favpick-'+id,'Select','choose mini')}</div>`}).join('')||sub('Tap a heart on the menu to save a favourite here.'),'profile')
}
function locations(){
  show('campus','Campus pickup',`${sub('Choose your demo campus. All meals go to Main Gate. Booked drops stay at their original location.')}<div class="list">${campuses.map((c,i)=>button('loc-'+i,`${icon('pin')} ${c} ${s.campus===i?icon('yes'):''}`,'rowbtn')).join('')}</div>`)
}
function activity(){
  show('activity','Swiggy Food MCP',`${tag('bolt','Local simulation')}${sub('Meal Genie searches sample kitchens and menus. Reviewing a meal updates a demo cart. Confirming creates a local order you can track. No requests go to Swiggy.')}
  <h3>Recent activity</h3>${s.log.length?s.log.slice(0,25).map(l=>`<div class="log"><code>${l.name}</code><span>${l.label}</span></div>`).join(''):sub('Ask Meal Genie for dinner to start a trace.')}${button('genie',icon('magic',18)+'Meal Genie','cta wide purple')}`)
}
function partnerView(){
  const orders=s.orders.filter(o=>o.campus===s.campus);
  const k=allKitchens[kitchenId];
  let content='';
  if(partner==='kitchen'){
    content=`<label class="field">Kitchen<select id="kitchen">${allKitchens.map((v,i)=>`<option value="${i}" ${kitchenId===i?'selected':''}>${v}</option>`).join('')}</select></label>
    ${sub('Prepare one batch per pickup window. Counts include sample orders and your bookings.')}
    ${[0,1].map(d=>`<h3>${d?'Tomorrow':'Today'} · ${dayLabel(dateAfter(d),true)}</h3>${slots.map((_,i)=>{
      const items=slotItems[i].map(id=>menu[id]).filter(m=>m.kitchen===k);
      const own=orders.find(o=>o.date===dateAfter(d)&&o.slot===i&&menu[o.id].kitchen===k);
      if(!items.length)return '';
      return `<div class="notice"><div><b>${mealTimes[i]} · ${3+Number(!!own)} bags</b>${items.map((m,j)=>`<p>${m.name} × ${(j?1:4-items.length)+Number(own?.id===m.id)}</p>`).join('')}</div></div>`}).join('')}`).join('')}`
  }else if(partner==='rider'){
    const rides=pending().filter(o=>o.campus===s.campus);
    content=`${line('rider','Ravi · Delivery partner','Each batch has one pickup, four bags and one stop at Main Gate.')}${rides.map(o=>`<div class="block"><h3>${menu[o.id].kitchen} · 4 bags</h3>${sub(`${dayLabel(o.date)} · ${mealTimes[o.slot]} · ${statuses[o.stage]}`)}${button((o.stage===2?'pickup-':'advance-')+o.code,['Pick up batch','Arrive at gate','Verify Aarav’s OTP'][o.stage],'cta wide')}</div>`).join('')||sub('Book a meal to start a shared delivery.')}`
  }else{
    const rated=orders.filter(o=>o.rating),sum=rated.reduce((a,o)=>a+o.rating,0);
    content=`${sub('Pilot dashboard · Illustrative baseline of 100 plans and 80 ratings, updated with this demo.')}
    <div class="metrics">${[['Plan usage',((1080+orders.length)/(1500+(s.plan?15:0))*100).toFixed(1)+'%'],['Meals per ride','4.0'],['Avg. gate wait','5 min'],['Meal rating',((352+sum)/(80+rated.length)).toFixed(2)+'/5']].map(([k,v])=>`<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
    ${line('people','This demo',`${orders.length} booked · ${orders.filter(o=>o.stage===3).length} collected · ${rated.length} rated`)}
    ${line('rider','4 orders, 1 rider trip','Each shared batch replaces three individual trips in this simulation.')}`
  }
  show('partner','Partner views',`${tag('pin',campuses[s.campus]+' · Main Gate')}<div class="switch mode">${[['kitchen','Kitchen'],['rider','Rider'],['ops','Ops']].map(([v,t])=>button('partner-'+v,t,partner===v?'on':'')).join('')}</div>${content}`,'','partner')
}
function resetDemo(){show('reset','Start over?',`${sub('This clears only the simulated plan, saved meals, activity and Gate Drops in this browser.')}
<div class="actions">${button('close','Cancel','secondary')}${button('really-reset','Reset demo','cta grow')}</div>`)}


function handle(action){
  const [kind,v]=action.split('-'),id=Number(v),o=s.orders.find(x=>x.code===id);
  if(action==='close'){close();return}
  if(kind==='go'){if(v==='explore'){filters.clear();search='';sort='Popular'}navigate(v);return}
  if(kind==='loc'){s.campus=id;close();render();return}
  if(kind==='save'){
    if(saved(id))s.saved=s.saved.filter(i=>i!==id);else s.saved.push(id);
    persist();updateMenu();toast(saved(id)?'Saved to favourites':'Removed from favourites');return
  }
  if(kind==='slot'){s.slot=id;render();return}
  if(kind==='chip'){
    if(v==='filter')return filterPanel();
    if(v==='veg')filters.delete('non');
    if(filters.has(v))filters.delete(v);else filters.add(v);
    updateMenu();return
  }
  if(kind==='meal')return mealDetail(id);
  if(kind==='favpick'){let slot=slotItems[s.slot].includes(id)?s.slot:1-s.slot;return mealDetail(id,'saved',availableDate(slot),slot)}
  if(kind==='track')return track(id);
  if(kind==='advance'&&o){if(o.stage<2)o.stage++;persist();render();return track(id)}
  if(kind==='pickup')return pickup(id);
  if(kind==='star'){
    rating=id;$$('.stars button').forEach((b,i)=>{b.classList.toggle('gold',i<id);b.setAttribute('aria-pressed',i+1===id)});$('button[data-act^="rate-"]').disabled=false;return
  }
  if(kind==='rate'&&o&&rating){o.rating=rating;persist();render();return track(id)}
  if(kind==='partner'){partner=v||'kitchen';if(!v&&s.orders[0])kitchenId=allKitchens.indexOf(menu[s.orders[0].id].kitchen);return partnerView()}
  if(kind==='day'){captureGenie();const g=genie;g.days=g.days.includes(id)?g.days.filter(d=>d!==id):[...g.days,id];g.results=null;return openGenie(true,true)}
  if(kind==='swap'){
    let g=genie,idx=g.available.findIndex(m=>m.id===g.results[id].id);
    g.results[id].id=g.available[(idx+1)%g.available.length].id;paintResults();return
  }
  if(kind==='example'){$('#gdiet').value='all';$('#gbudget').value=90;$('#gslot').value=s.slot;$('#prompt').value=$(`[data-act="${action}"]`).textContent;return recommend()}
  if(kind==='pick'){let r=genie.results[id];return mealDetail(r.id,'genie',r.date,r.slot)}
  switch(action){
    case 'clear':close();filters.clear();search='';sort='Popular';render();break;
    case 'apply':applyFilter();break;
    case 'campus':locations();break;
    case 'how':how();break;
    case 'join':selected=null;genie.resume=modal==='genie'&&genie.week;onboard();break;
    case 'join-again':genie.resume=false;onboard();break;
    case 'verify':verify();break;
    case 'fill-verification':$('.error').textContent='';$('#vcode').value='5826';$('#vcode').focus();break;
    case 'activate':activate();break;
    case 'return-detail':mealDetail(selected.id,detailFrom,selected.date,selected.slot);break;
    case 'confirm':confirmMeal();break;
    case 'browse':filters.clear();search='';navigate('explore');$('.menu').scrollIntoView({block:'start'});break;
    case 'genie':openGenie();break;
    case 'weekly':openGenie(true);break;
    case 'genie-back':openGenie(genie.week,true);break;
    case 'recommend':recommend();break;
    case 'book-week':{
      let orders=bookMany(genie.results);render();
      if(orders)show('week-done','Your week is booked!',`<div class="success">${icon('done')}${orders.length} credits used · ${s.left} left</div>${orders.map(orderRow).join('')}${button('go-drops','See Gate Drops','cta wide')}`);
      else show('conflict','Check your schedule',sub('These meals no longer fit your available credits, plan dates or drop windows. No credits were taken.')+button('go-plan','View My Plan','cta wide'));
      break}
    case 'profile':profile();break;
    case 'favourites':favourites();break;
    case 'activity':activity();break;
    case 'reset':resetDemo();break;
    case 'really-reset':s=blank();filters.clear();search='';sort='Popular';genie={};selected=null;persist();navigate('explore');toast('Demo reset');break;
    case 'video':showVideo();break;
  }
}
document.addEventListener('click',e=>{let a=e.target.closest('[data-act]');if(a&&!a.disabled)handle(a.dataset.act)});
document.addEventListener('input',e=>{
  if(e.target.closest('form')&&$('.error'))$('.error').textContent='';if(e.target.id==='search'){search=e.target.value;updateMenu()}
  if(['gdiet','gbudget','gslot','prompt'].includes(e.target.id)){
    if(e.target.id!=='prompt'&&$('#prompt'))$('#prompt').value='';
    $('#results').innerHTML='';genie.results=null
  }
});
document.addEventListener('change',e=>{if(e.target.id==='kitchen'){kitchenId=Number(e.target.value);partnerView()}});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const error=msg=>{$('.error').textContent=msg};
  if(e.target.id==='verifyForm'){
    if(!/^[^\s@]+@[a-z0-9.-]+\.(?:ac\.in|edu(?:\.in)?|university|college)$/i.test($('#mail').value.trim()))return error('Use your .ac.in or .edu college email, or try aarav@campus.ac.in.');
    verifyCode()
  }else if(e.target.id==='codeForm'){
    if($('#vcode').value!=='5826')return error('Incorrect code. Try 5826 for this demo.');
    verified()
  }else if(e.target.id==='pickupForm'){
    let o=s.orders.find(o=>o.code===Number(e.target.dataset.code));
    if($('#otp').value!==o.otp)return error('That code doesn’t match. Use the four digits on the student’s screen.');
    o.stage=3;persist();render();track(o.code)
  }else if(e.target.id==='genieForm')recommend()
});
function showVideo(){
  show('video','Aarav’s Gate Drop',`<video controls playsinline autoplay preload="metadata" poster="art/cover.jpg" aria-label="Aarav’s Gate Drop, captioned prototype walkthrough" src="walkthrough.mp4"></video>${sub('Student prototype · Meal Genie and Swiggy Food MCP actions are simulated.')}${button('close','Try it yourself','cta wide')}`,'','video');
}
panel.addEventListener('close',()=>{
  panel.querySelector('video')?.pause();
  if(location.hash==='#walkthrough')history.replaceState(null,'',location.pathname+location.search)
});
window.addEventListener('hashchange',()=>{if(location.hash==='#walkthrough')showVideo();else if(modal==='video')close()});
if(s.plan&&dateAfter(29,s.since)<today()){s.plan=false;s.left=0}
render();
if(location.hash==='#walkthrough')showVideo();

