/* Airline Ticker tab and the Hotels | Airline Ticker switch (v0.16.0). */
(function(){
  var tabs={hotels:document.getElementById('tabHotels'),flights:document.getElementById('tabFlights')};
  var subs={hotels:'Hotels: cash, points and ¢/pt',flights:'Flights: cash and Chase points'};
  function show(k,save){
    document.body.classList.toggle('fl',k==='flights');
    for(var t in tabs){tabs[t].setAttribute('aria-selected',t===k?'true':'false');tabs[t].tabIndex=t===k?0:-1}
    document.getElementById('siteSub').textContent=subs[k];
    if(save){try{localStorage.setItem('tickerTab',k)}catch(e){}}
  }
  tabs.hotels.addEventListener('click',function(){show('hotels',true)});
  tabs.flights.addEventListener('click',function(){show('flights',true)});
  document.querySelector('#site [role=tablist]').addEventListener('keydown',function(e){
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){var k=document.body.classList.contains('fl')?'hotels':'flights';show(k,true);tabs[k].focus();e.preventDefault()}
  });
  var start='hotels';
  if(location.hash==='#flights')start='flights';
  else{try{if(localStorage.getItem('tickerTab')==='flights')start='flights'}catch(e){}}
  show(start,false);

  // Airline columns. Saved in this browser only.
  var DEF=['Delta','Alaska','Hawaiian','JAL','ANA','ZIPAIR'];
  var CABINS=[['economy','Economy'],['premium_economy','Premium economy'],['business','Business'],['first','First']];
  var ALIAS={jal:['jal','japan airlines'],ana:['ana','all nippon airways'],hawaiian:['hawaiian','hawaiian airlines'],alaska:['alaska','alaska airlines'],delta:['delta'],zipair:['zipair','zipair tokyo'],united:['united'],american:['american'],southwest:['southwest']};
  var SITE={delta:'https://www.delta.com/',alaska:'https://www.alaskaair.com/',hawaiian:'https://www.hawaiianairlines.com/',jal:'https://www.jal.co.jp/ar/en/',ana:'https://www.ana.co.jp/en/us/',zipair:'https://www.zipair.net/en',united:'https://www.united.com/',american:'https://www.aa.com/',southwest:'https://www.southwest.com/'};
  var SHEET='1KZwYnDLTTn5uJV1bze-Lk3qzCR2Rx6CLCTRj63pi2Ic',GS='Google Sheets',mcp=null;
  var air,routes,hiddenR,quotes=[],master=[];
  function ls(k,d){try{var v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v}catch(e){return d}}
  function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  air=ls('flAirlines',null);if(!Array.isArray(air)||!air.length)air=DEF.slice();
  routes=ls('flRoutes',['LAX-HNL']);hiddenR=ls('flHiddenRoutes',[]);
  // Airports for the route drop-downs: code, city, country. Grouped by region.
  var AIRPORTS=[
    ['US West',[['LAX','Los Angeles','USA'],['SFO','San Francisco','USA'],['SAN','San Diego','USA'],['SJC','San Jose','USA'],['OAK','Oakland','USA'],['SNA','Orange County','USA'],['BUR','Burbank','USA'],['LGB','Long Beach','USA'],['ONT','Ontario CA','USA'],['SMF','Sacramento','USA'],['SBA','Santa Barbara','USA'],['PSP','Palm Springs','USA'],['LAS','Las Vegas','USA'],['PHX','Phoenix','USA'],['SEA','Seattle','USA'],['PDX','Portland','USA'],['SLC','Salt Lake City','USA'],['DEN','Denver','USA']]],
    ['Hawaii',[['HNL','Honolulu, Oahu','USA (Hawaii)'],['OGG','Kahului, Maui','USA (Hawaii)'],['KOA','Kona, Big Island','USA (Hawaii)'],['ITO','Hilo, Big Island','USA (Hawaii)'],['LIH','Lihue, Kauai','USA (Hawaii)']]],
    ['Japan',[['NRT','Tokyo Narita','Japan'],['HND','Tokyo Haneda','Japan'],['KIX','Osaka Kansai','Japan'],['ITM','Osaka Itami','Japan'],['NGO','Nagoya','Japan'],['FUK','Fukuoka','Japan'],['CTS','Sapporo','Japan'],['OKA','Okinawa','Japan']]],
    ['Other US',[['JFK','New York JFK','USA'],['ORD','Chicago','USA'],['DFW','Dallas','USA'],['ATL','Atlanta','USA']]],
    ['Asia and Pacific',[['ICN','Seoul Incheon','South Korea'],['TPE','Taipei','Taiwan'],['HKG','Hong Kong','Hong Kong'],['SIN','Singapore','Singapore'],['BKK','Bangkok','Thailand'],['MNL','Manila','Philippines'],['GUM','Guam','USA (Guam)']]],
    ['Canada and Mexico',[['YVR','Vancouver','Canada'],['MEX','Mexico City','Mexico'],['CUN','Cancun','Mexico'],['SJD','Los Cabos','Mexico']]]
  ];
  var AP={};AIRPORTS.forEach(function(g){g[1].forEach(function(a){AP[a[0]]=a})});
  function apShort(c){var a=AP[c];return a?c+' ('+a[2]+')':c}
  function routeLabel(r){var x=r.split('-');return apShort(x[0])+' → '+apShort(x[1])}
  function fillAirports(sel,def){
    AIRPORTS.forEach(function(g){var og=document.createElement('optgroup');og.label=g[0];
      g[1].forEach(function(a){var o=document.createElement('option');o.value=a[0];o.textContent=a[0]+' · '+a[1]+', '+a[2];og.appendChild(o)});
      sel.appendChild(og)});
    sel.value=def;
  }
  function el(tag,txt,cls){var n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n}
  function $f(id){return document.getElementById(id)}
  function esc(s){return String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim()}
  function matches(col,name){var n=' '+esc(name)+' ',al=ALIAS[esc(col)]||[esc(col)];
    for(var i=0;i<al.length;i++){if(n.indexOf(' '+al[i]+' ')>=0)return true}return false}
  function safeUrl(u){return /^https:\/\/[^\s"'<>]+$/.test(u||'')?u:''}
  function money(n){return '$'+Math.round(n).toLocaleString('en-US')}
  var COLS=['quote_id','observed_at','source','route_id','depart_date','cabin','airline','flight_numbers','stops','duration_min','depart_time','arrive_time','cash_usd','currency','price_level','booking_url','status','notes','run_id','collector','trip_type','return_date'];
  function toObj(r){var o={};COLS.forEach(function(c,i){o[c]=r[i]==null?'':String(r[i])});o.cash=parseFloat(o.cash_usd);return o}
  function allRoutes(){
    var m=master.filter(function(r){return r[0]&&String(r[4]||'Yes').toLowerCase()!=='no'}).map(function(r){return String(r[0]).toUpperCase()});
    var all=m.concat(routes.filter(function(r){return m.indexOf(r)<0}));
    return all.filter(function(r){return hiddenR.indexOf(r)<0});
  }
  fillAirports($f('flFromAp'),'LAX');fillAirports($f('flToAp'),'HNL');
  var rs=$f('flRoute');
  function drawR(sel){var cur=sel||rs.value||ls('flRouteSel','');rs.textContent='';
    allRoutes().forEach(function(r){var o=el('option',routeLabel(r));o.value=r;rs.appendChild(o)});
    if(cur&&allRoutes().indexOf(cur)>=0)rs.value=cur;}
  rs.addEventListener('change',function(){lsSet('flRouteSel',rs.value);draw()});
  function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  $f('flRouteAdd').addEventListener('click',function(){
    var a=$f('flFromAp'),b=$f('flToAp');
    var x=a.value,y=b.value;
    if(!/^[A-Z]{3}$/.test(x)||!/^[A-Z]{3}$/.test(y)||x===y){setMeta('Pick two different airports.');b.focus();return}
    var r=x+'-'+y;hiddenR=hiddenR.filter(function(h){return h!==r});lsSet('flHiddenRoutes',hiddenR);
    var inMaster=master.some(function(m){return String(m[0]).toUpperCase()===r});
    if(routes.indexOf(r)<0){routes.push(r);lsSet('flRoutes',routes)}
    if(apiOn&&!inMaster){
      if(!pass()){setMeta('Route saved in this browser. Type your board passcode under FLIGHT HELPER to save it for every device.')}
      else api('/api/routes',{route:r}).then(function(){master.push([r,x,y,'','Yes']);setMeta('Route '+routeLabel(r)+' saved.')})
        .catch(function(e){setMeta('Could not save the route to the helper ('+e.message+'). It is saved in this browser.')});
    }
    else if(mcp&&!inMaster){
      mcp.callTool(GS,'append_values',{spreadsheetId:SHEET,range:'flight_master!A1',values:[[r,x,y,'economy,premium_economy,business,first','Yes',today(),'Added from the board']]})
        .then(function(){master.push([r,x,y,'','Yes']);setMeta('Route '+routeLabel(r)+' saved to your sheet.')})
        .catch(function(){setMeta('Could not save the route to the sheet. It is saved in this browser.')});
    }
    drawR(r);lsSet('flRouteSel',r);draw();
  });
  $f('flRouteDel').addEventListener('click',function(){
    if(allRoutes().length<2)return;var r=rs.value;
    routes=routes.filter(function(x){return x!==r});lsSet('flRoutes',routes);
    hiddenR.push(r);lsSet('flHiddenRoutes',hiddenR);drawR();draw();
    setMeta('Hid '+routeLabel(r)+' on this board. To stop its price checks too, set track to No in the flight_master tab.');
  });
  var ur=$f('flUr');var u0=ls('flUr',null);if(u0)ur.value=u0;
  ur.addEventListener('change',function(){lsSet('flUr',ur.value);draw()});
  function setMeta(t){$f('flMeta').textContent=t}
  // date range with one picked day: the picked day stays inside the range
  var f=$f('flFrom'),t=$f('flTo'),p=$f('flPick');
  function iso(d){return d.toISOString().slice(0,10)}
  var now=new Date();f.value=ls('flFromV',iso(new Date(now.getTime()+30*864e5)));t.value=ls('flToV',iso(new Date(now.getTime()+60*864e5)));p.value=ls('flPickV',f.value);
  function clamp(){p.min=f.value;p.max=t.value;if(t.value<f.value)t.value=f.value;if(p.value<f.value)p.value=f.value;if(p.value>t.value)p.value=t.value;
    lsSet('flFromV',f.value);lsSet('flToV',t.value);lsSet('flPickV',p.value)}
  [f,t,p].forEach(function(n){n.addEventListener('change',function(){clamp();draw()})});clamp();
  var rt=$f('flRet'),tripSel=$f('flTrip'),allAir=$f('flAllAir');
  tripSel.value=ls('flTripV','one_way');allAir.checked=ls('flAllAirV',true)!==false;
  tripSel.addEventListener('change',function(){lsSet('flTripV',tripSel.value);draw()});
  allAir.addEventListener('change',function(){lsSet('flAllAirV',allAir.checked);draw()});
  function addDays(iso,n){var x=iso.split('-');var d=new Date(Date.UTC(+x[0],+x[1]-1,+x[2])+n*864e5);return d.toISOString().slice(0,10)}
  rt.value=ls('flRetV','')||addDays(p.value,7);
  function clampRet(){if(!rt.value||rt.value<=p.value)rt.value=addDays(p.value,7);rt.min=addDays(p.value,1);lsSet('flRetV',rt.value)}
  rt.addEventListener('change',function(){clampRet();draw()});p.addEventListener('change',function(){clampRet();draw()});clampRet();
  var paxIn=$f('flPax');paxIn.value=ls('flPaxV',1);
  function paxN(){var n=parseInt(paxIn.value,10);return n>=1&&n<=9?n:1}
  paxIn.addEventListener('change',function(){paxIn.value=paxN();lsSet('flPaxV',paxN());draw()});
  // Departure time window (hours 0-23). From "Any time" to "Any time" = no limit = cheapest at any time.
  var tFrom=$f('flTimeFrom'),tTo=$f('flTimeTo');
  function hourLabel(h){var ap=h<12?'AM':'PM',x=h%12||12;return x+':00 '+ap}
  (function(){var o=el('option','Any time');o.value='';tFrom.appendChild(o);o=el('option','Any time');o.value='';tTo.appendChild(o);
    for(var hh=0;hh<24;hh++){var a=el('option',hourLabel(hh));a.value=hh;tFrom.appendChild(a);var b=el('option',hourLabel(hh).replace(':00',':59'));b.value=hh;tTo.appendChild(b)}})();
  tFrom.value=ls('flTFromV','');tTo.value=ls('flTToV','');
  function timeWin(){ // [from,to] hours, or null for any time
    if(tFrom.value===''&&tTo.value==='')return null;
    var a=tFrom.value===''?0:+tFrom.value,b=tTo.value===''?23:+tTo.value;
    if(b<a){var c=a;a=b;b=c}return [a,b];
  }
  function inWindow(timeStr,w){ // timeStr like "7:57" or "07:57"
    if(!w)return true;var hh=parseInt(String(timeStr||'').split(':')[0],10);
    return !isNaN(hh)&&hh>=w[0]&&hh<=w[1];
  }
  [tFrom,tTo].forEach(function(x){x.addEventListener('change',function(){lsSet('flTFromV',tFrom.value);lsSet('flTToV',tTo.value);draw()})});
  var stopsSel=$f('flStops'),sortSel=$f('flSort');
  stopsSel.value=ls('flStopsV','any');sortSel.value=ls('flSortV','cheap');
  stopsSel.addEventListener('change',function(){lsSet('flStopsV',stopsSel.value);draw()});
  sortSel.addEventListener('change',function(){lsSet('flSortV',sortSel.value);draw()});
  function stopsOk(q){var v=stopsSel.value;if(v==='any')return true;var n=parseInt(q.stops,10)||0;return v==='0'?n===0:n>0}
  function cheapest(list){return list.reduce(function(m,q){return !m||q.cash<m.cash?q:m},null)}
  function latestPair(list){ // cheapest in the newest check, and cheapest in the check before it
    var runs={};list.forEach(function(q){var r=q.run_id||q.observed_at;(runs[r]=runs[r]||[]).push(q)});
    var keys=Object.keys(runs).sort(function(a,b){var x=runs[a][0].observed_at,y=runs[b][0].observed_at;return x<y?1:x>y?-1:0});
    return [cheapest(runs[keys[0]]),keys[1]?cheapest(runs[keys[1]]):null];
  }
  function tripOf(q){return q.trip_type||'one_way'}
  function draw(){
    var h=$f('flHead'),b=$f('flBody'),route=rs.value,day=p.value,ret=rt.value,cpp=parseFloat(ur.value)||1,pax=paxN(),main=tripSel.value;
    h.textContent='';b.textContent='';
    var forRoute=quotes.filter(function(q){return q.route_id.toUpperCase()===route&&q.status==='ok'&&q.cash>0});
    var tw=timeWin();
    var forDay=forRoute.filter(function(q){return q.depart_date===day&&stopsOk(q)&&inWindow(q.depart_time,tw)&&(tripOf(q)==='one_way'||q.return_date===ret)});
    // airlines: your columns, plus any other airline with a price that day (if ticked)
    var cols=air.slice();
    if(allAir.checked)forDay.forEach(function(q){
      if(q.airline.indexOf(' + ')>=0)return;
      if(!cols.some(function(a){return matches(a,q.airline)}))cols.push(q.airline)});
    var cell={};cols.forEach(function(a){cell[a]={};CABINS.forEach(function(c){
      var l=forDay.filter(function(q){return q.cabin===c[0]&&matches(a,q.airline)});
      var ow=l.filter(function(q){return tripOf(q)==='one_way'}),rtl=l.filter(function(q){return tripOf(q)==='round_trip'});
      cell[a][c[0]]={one_way:ow.length?latestPair(ow):null,round_trip:rtl.length?latestPair(rtl):null}})});
    function pick(a,c){var v=cell[a][c];return v[main]||null}
    function key(a){for(var i=0;i<CABINS.length;i++){var v=pick(a,CABINS[i][0]);if(v)return [i,v[0].cash]}return [99,0]}
    var order=cols.slice();
    if(sortSel.value==='cheap')order.sort(function(a,b){var x=key(a),y=key(b);return x[0]-y[0]||x[1]-y[1]});
    var rowMin={};CABINS.forEach(function(c){var m=null;order.forEach(function(a){var v=pick(a,c[0]);if(v&&(m==null||v[0].cash<m))m=v[0].cash});rowMin[c[0]]=m});
    h.appendChild(el('th','CABIN'));
    order.forEach(function(a){var i=air.indexOf(a);
      var th=el('th'),site=SITE[esc(a)];
      if(site){var l=el('a',a.toUpperCase());l.href=site;l.target='_blank';l.rel='noopener';l.style.color='var(--amb)';l.title='Open '+a+"'s website";th.appendChild(l)}
      else th.appendChild(document.createTextNode(a.toUpperCase()));
      if(i<0){var plus=el('button','+');plus.type='button';plus.title='Found on this day. Click to keep '+a+' as a column.';plus.setAttribute('aria-label','Keep '+a+' as a column');
        plus.style.cssText='min-height:20px;padding:0 5px;font-size:12px;background:none;border:0;color:var(--dn)';
        plus.addEventListener('click',function(){air.push(a);lsSet('flAirlines',air);draw()});th.appendChild(plus)}
      else{var x=el('button','×');x.type='button';x.setAttribute('aria-label','Remove '+a);
        x.style.cssText='min-height:20px;padding:0 5px;font-size:12px;background:none;border:0;color:var(--dim)';
        x.addEventListener('click',function(){air.splice(i,1);lsSet('flAirlines',air);draw()});th.appendChild(x)}
      h.appendChild(th);
    });
    function line(pr,label,big){
      var q=pr[0],prev=pr[1],d=el('div');
      d.appendChild(el('span',label+' ','tlab'));
      var cash=el('b',money(q.cash*pax));cash.style.color=big?'var(--ink)':'#cfcfcf';if(!big)cash.style.fontWeight='600';d.appendChild(cash);
      if(pax>1){var each=el('small',' ('+money(q.cash)+' each)');each.style.cssText='color:var(--dim);font-size:11px';d.appendChild(each)}
      if(prev&&prev.cash>0&&prev.cash!==q.cash){var arw=el('b',q.cash<prev.cash?' ▼':' ▲',q.cash<prev.cash?'dn':'up');arw.title='Last check: '+money(prev.cash)+' each';d.appendChild(arw)}
      var url=safeUrl(q.booking_url);
      if(url){var bl=el('a',' Buy ↗');bl.href=url;bl.target='_blank';bl.rel='noopener';bl.style.fontSize='12px';
        bl.title='Opens this '+(label==='RT'?'round-trip':'one-way')+' search on Google Flights. Pick the flight and buy it there yourself.';d.appendChild(bl)}
      return d;
    }
    CABINS.forEach(function(c){
      var tr=el('tr');tr.appendChild(el('td',c[1]));
      order.forEach(function(a){
        var td=el('td'),v=cell[a][c[0]],pr=v[main],other=v[main==='one_way'?'round_trip':'one_way'];
        if(!pr&&!other){td.textContent='—';tr.appendChild(td);return}
        var shown=pr||other,q=shown[0];
        if(pr&&q.cash===rowMin[c[0]]){td.style.boxShadow='inset 0 0 0 2px var(--dn)';td.title='Cheapest '+c[1]+(main==='one_way'?' one way':' round trip')+' on this day'}
        var lab={one_way:'1-way',round_trip:'RT'};
        if(pr)td.appendChild(line(pr,lab[main],true));
        if(other)td.appendChild(line(other,lab[main==='one_way'?'round_trip':'one_way'],!pr));
        var pts=el('div','≈'+Math.round(q.cash*pax/(cpp/100)).toLocaleString('en-US')+' pts');pts.style.cssText='color:var(--blue);font-size:12px';
        pts.title='Chase points through Chase Travel at '+cpp+' ¢/pt, for the '+(pr?(main==='one_way'?'one-way':'round-trip'):'other')+' price';td.appendChild(pts);
        var info=el('div',(q.stops==='0'?'nonstop':q.stops+' stop'+(q.stops==='1'?'':'s'))+(q.depart_time?' · '+q.depart_time:''));info.style.cssText='font-size:11px;color:var(--dim)';
        info.title=(q.airline+' '+q.flight_numbers+' · checked '+q.observed_at).trim();td.appendChild(info);
        tr.appendChild(td);
      });
      b.appendChild(tr);
    });
    // which days in the range already have prices
    var days={};forRoute.forEach(function(q){if(q.depart_date>=f.value&&q.depart_date<=t.value)days[q.depart_date]=1});
    var ds=Object.keys(days).sort(),dl=$f('flDays');dl.textContent='';
    if(ds.length){dl.appendChild(document.createTextNode('Days with saved prices in this range: '));
      ds.forEach(function(d){var bt=el('button',d.slice(5).replace('-','/'));bt.type='button';bt.style.cssText='min-height:24px;font-size:12px;padding:0 6px;margin:0 4px 2px 0'+(d===day?';background:var(--amb);color:#000':'');
        bt.addEventListener('click',function(){p.value=d;clamp();draw()});dl.appendChild(bt)})}
    else dl.textContent='No saved prices for '+routeLabel(route)+' in this date range yet.';
    $f('flCmd').textContent=cmdFor(route,day,ret,main==='round_trip'?'both':'one_way');
    drawBuy();
  }
  // ---- Best time to buy: analysis of price history ----
  var insights=[],hist=[],jumped=false;
  var buyCab=$f('flBuyCabin');buyCab.value=ls('flBuyCabV','economy');
  buyCab.addEventListener('change',function(){lsSet('flBuyCabV',buyCab.value);drawBuy()});
  var WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  var MINDAYS=14;
  function dayNum(iso){var x=iso.split('-');return Date.UTC(+x[0],+x[1]-1,+x[2])/864e5}
  function fmtDay(iso){var x=iso.split('-');return new Date(Date.UTC(+x[0],+x[1]-1,+x[2])).toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'})}
  function median(a){var b=a.slice().sort(function(x,y){return x-y}),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2}
  function avg(a){return a.reduce(function(x,y){return x+y},0)/a.length}
  function series(route,day,cab){ // one price per calendar day: Google's history; on days we checked ourselves, our cheapest price wins
    var byDay={},seen={};
    hist.filter(function(h){return h[1]===route&&h[2]===day&&h[3]===cab&&+h[5]>0&&(h[7]||'one_way')==='one_way'})
      .sort(function(a,b){return a[0]<b[0]?-1:1})
      .forEach(function(h){byDay[h[4]]=+h[5]});
    quotes.filter(function(q){return q.route_id.toUpperCase()===route&&q.depart_date===day&&q.cabin===cab&&q.status==='ok'&&q.cash>0&&tripOf(q)==='one_way'})
      .forEach(function(q){var d=q.observed_at.slice(0,10);if(!seen[d]||q.cash<seen[d])seen[d]=q.cash});
    for(var d in seen)byDay[d]=seen[d];
    return Object.keys(byDay).sort().map(function(d){return {d:d,p:byDay[d]}});
  }
  function bars(title,items,unit){
    var box=el('div');box.appendChild(el('h3',title));
    var max=Math.max.apply(null,items.map(function(i){return i.v}));
    var min=Math.min.apply(null,items.map(function(i){return i.v}));
    items.forEach(function(i){
      var r=el('div','', 'row'+(i.v===min?' best':''));r.appendChild(el('span',i.label));
      var tr=el('div','','track'),fl=el('div','','fill');fl.style.width=(max?Math.max(4,i.v/max*100):0)+'%';tr.appendChild(fl);r.appendChild(tr);
      var v=el('span',money(i.v));v.title=i.n+' day'+(i.n===1?'':'s')+' of prices';r.appendChild(v);box.appendChild(r);
    });
    return box;
  }
  function drawBuy(){
    var out=$f('flBuy');if(!out)return;out.textContent='';
    var route=rs.value,day=p.value,cab=buyCab.value,s=series(route,day,cab);
    var ins=insights.filter(function(i){return i[1]===route&&i[2]===day&&i[3]===cab&&(i[9]||'one_way')==='one_way'}).sort(function(a,b){return a[0]<b[0]?1:-1})[0];
    if(s.length<MINDAYS){
      out.appendChild(el('p','Not enough price history yet for '+routeLabel(route)+' on '+fmtDay(day)+' ('+s.length+' of '+MINDAYS+' days). One check usually brings about 60 days of Google\'s history, so this fills in after the first check of this route, day and cabin.','note'));
      return;
    }
    var prices=s.map(function(x){return x.p}),now=s[s.length-1],low=s.reduce(function(m,x){return x.p<m.p?x:m}),med=median(prices);
    var dep=dayNum(day),nowBefore=dep-dayNum(now.d);
    // verdict
    var level=ins?String(ins[5]||''):'',verdict,color;
    if(now.p<=low.p*1.05||level==='low'){verdict='Good time to buy: the price is near the lowest seen.';color='var(--dn)'}
    else if(now.p>=med*1.15||level==='high'){verdict='Pricey right now: about '+Math.round((now.p/med-1)*100)+'% above the usual price. Wait if you can.';color='var(--up)'}
    else{verdict='Normal price: within the usual range. No rush, but no bargain.';color='var(--amb)'}
    var v=el('div',verdict,'verdict');v.style.color=color;out.appendChild(v);
    var st=el('div','','stats');
    function stat(k,val,tip){var d=el('div');d.appendChild(el('b',k));d.appendChild(document.createTextNode(val));if(tip)d.title=tip;st.appendChild(d)}
    stat('NOW',money(now.p)+' · '+fmtDay(now.d));
    stat('LOWEST SEEN',money(low.p)+' · '+fmtDay(low.d)+' · '+(dep-dayNum(low.d))+' days before');
    stat('USUAL (MEDIAN)',money(med),'Middle price of '+s.length+' days');
    if(ins)stat('GOOGLE SAYS',(level||'?')+(ins[6]&&ins[7]?' · typical '+money(+ins[6])+'–'+money(+ins[7]):''),'Google Flights price level for this search');
    stat('DAYS LEFT',nowBefore+' days to departure');
    out.appendChild(st);
    // weekday of buying
    var wk={};s.forEach(function(x){var w=new Date(dayNum(x.d)*864e5).getUTCDay();(wk[w]=wk[w]||[]).push(x.p)});
    var wItems=[1,2,3,4,5,6,0].filter(function(w){return wk[w]}).map(function(w){return {label:WD[w].slice(0,3),v:Math.round(avg(wk[w])),n:wk[w].length}});
    // how far ahead
    var B=[[91,9999,'91+ days'],[61,90,'61–90 days'],[31,60,'31–60 days'],[15,30,'15–30 days'],[0,14,'0–14 days']],bk={};
    s.forEach(function(x){var b=dep-dayNum(x.d);B.forEach(function(r,i){if(b>=r[0]&&b<=r[1])(bk[i]=bk[i]||[]).push(x.p)})});
    var bItems=B.map(function(r,i){return bk[i]?{label:r[2],v:Math.round(avg(bk[i])),n:bk[i].length}:null}).filter(Boolean);
    var grid=el('div','','bars');
    var enoughWk=wItems.filter(function(i){return i.n>=2}).length>=5;
    grid.appendChild(enoughWk?bars('Average price by day of the week you buy',wItems):el('p','Day of the week: needs at least 2 prices on 5 different weekdays.','note'));
    grid.appendChild(bItems.length>=2?bars('Average price by how far ahead you buy',bItems):el('p','How far ahead: needs prices from at least 2 of these ranges.','note'));
    out.appendChild(grid);
    var tips=[];
    if(enoughWk){var bw=wItems.reduce(function(m,i){return i.v<m.v?i:m}),aw=Math.round(avg(wItems.map(function(i){return i.v})));
      if(aw-bw.v>=5)tips.push('Cheapest day of the week to buy so far: '+WD[[1,2,3,4,5,6,0][wItems.indexOf(bw)]]+' (about '+money(aw-bw.v)+' below the weekly average).');
      else tips.push('The day of the week makes almost no difference on this route (under $5).')}
    if(bItems.length>=2){var bb=bItems.reduce(function(m,i){return i.v<m.v?i:m});tips.push('Cheapest time to buy so far: '+bb.label+' before departure.')}
    tips.forEach(function(t){out.appendChild(el('p',t,'note'))});
    out.appendChild(el('p','Based on '+s.length+' days of prices for this exact route, day and cabin. Past patterns are a hint, not a promise: airlines can change prices any time, and seats at the lowest price can sell out.','note'));
  }
  // ---- Refresh: save a flight request (separate from the hotel Board requests) ----
  var reqs=[],reqTrips=$f('flReqTrips');reqTrips.value=ls('flReqTripsV','both');
  reqTrips.addEventListener('change',function(){lsSet('flReqTripsV',reqTrips.value)});
  function nowStamp(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
  function cmdFor(route,day,ret,trips){var w=timeWin();return 'run the flight check '+route+' '+day+(trips!=='one_way'?' round trip back '+ret:'')+(w?' leaving '+hourLabel(w[0])+' to '+hourLabel(w[1]).replace(':00',':59'):'')}
  function reqBar(text,cmd){
    var b=$f('flReqBar');b.textContent='';b.hidden=false;b.appendChild(document.createTextNode(text+' '));
    if(cmd){var c=el('span',cmd,'cmd');b.appendChild(c);
      var btn=el('button','Copy words');btn.type='button';
      btn.addEventListener('click',function(){try{navigator.clipboard.writeText(cmd).then(function(){btn.textContent='Copied'},function(){btn.textContent='Select and copy the words'})}catch(e){btn.textContent='Select and copy the words'}});
      b.appendChild(btn)}
  }
  $f('flRefresh').addEventListener('click',function(){
    var route=rs.value,day=p.value,ret=rt.value,trips=reqTrips.value,pax=paxN();
    if(!route||!day){reqBar('Pick a route and a day first.');return}
    if(day<today()){reqBar('The picked day is in the past. Pick a future day.');return}
    var n=trips==='both'?8:4,cmd=cmdFor(route,day,ret,trips);
    if(apiOn){runCheck(route,day,ret,trips,pax,n);return}
    if(!mcp){reqBar('This view-only board cannot save requests. To check prices, type in your Claude project chat:',cmd);return}
    var btn=$f('flRefresh');btn.disabled=true;
    mcp.callTool(GS,'append_values',{spreadsheetId:SHEET,range:'flight_requests!A1',values:[[nowStamp(),route,day,trips==='one_way'?'':ret,trips,'economy,premium_economy,business,first',pax,n,'pending','','Saved from the board',timeWin()?timeWin().join(','):'any']]})
      .then(function(){
        reqs.unshift([nowStamp(),route,day,trips==='one_way'?'':ret,trips,'',String(pax),String(n),'pending','','']);drawReqs();
        reqBar('Saved, NOT STARTED. Step 2: type these words in your Claude project chat to start it ('+n+' searches):',cmd);
        try{mcp.invalidate(GS,'get_values')}catch(e){}
      })
      .catch(function(){reqBar('Could not save the request to your sheet. You can still type in your Claude project chat:',cmd)})
      .then(function(){btn.disabled=false});
  });
  function drawReqs(){
    var ul=$f('flReqs');if(!ul)return;ul.textContent='';
    if(!reqs.length){ul.appendChild(el('li','None yet.','note'));return}
    reqs.slice(0,8).forEach(function(r){
      var st=String(r[8]||'pending').toLowerCase(),trips={both:'1-way + RT',one_way:'1-way',round_trip:'RT'}[r[4]]||r[4];
      var li=el('li');var b=el('b',st==='pending'?'NOT STARTED':st.toUpperCase());
      b.style.color=st==='done'?'var(--dn)':st==='pending'?'#ff7a82':'var(--amb)';li.appendChild(b);
      li.appendChild(document.createTextNode(' · '+routeLabel(String(r[1]).toUpperCase())+' · '+fmtDay(String(r[2]))+(r[3]?' → back '+fmtDay(String(r[3])):'')+' · '+trips+' · '+(r[6]||1)+' traveler'+(String(r[6])==='1'||!r[6]?'':'s')+(r[11]&&r[11]!=='any'?' · leave '+String(r[11]).replace(',','–')+'h':'')+' · saved '+r[0]+(r[9]?' · '+r[9]:'')));
      ul.appendChild(li);
    });
  }
  function vals(r){var p=r&&r.payload;return (p&&(p.values||(p.content&&p.content.values)))||[]}
  function onQuotes(list){
    quotes=list.map(toObj);
    if(!jumped){jumped=true;var r0=rs.value,d0=p.value;
      var have=quotes.filter(function(q){return q.route_id.toUpperCase()===r0&&q.status==='ok'}).map(function(q){return q.depart_date});
      if(have.length&&have.indexOf(d0)<0){have.sort();var near=have.filter(function(d){return d>=today()})[0]||have[have.length-1];
        if(near<f.value)f.value=near;if(near>t.value)t.value=near;p.value=near;clamp();clampRet();
        setTimeout(function(){setMeta('Jumped the picked day to '+fmtDay(near)+', the nearest day with saved prices for '+routeLabel(r0)+'.')},50);
        if(apiOn)setTimeout(loadApi,100)}}
    var last=quotes.reduce(function(m,q){return q.observed_at>m?q.observed_at:m},'');
    setMeta(quotes.length?quotes.length+' flight prices saved for this route · last check '+(last?new Date(last).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' Pacific':'?'):'No flight prices saved for this route yet');
    draw();
  }
  // ---- Flight helper (Cloudflare Worker): works without Claude (v0.16.0) ----
  // The helper keeps the SerpApi key secret and runs the searches. This page only knows its address
  // and, on your own devices, the board passcode you typed (saved in this browser only).
  var DEFAULT_API='';
  var apiOn=false,apiTimer=null,checking=false;
  var apiIn=$f('flApi'),passIn=$f('flPass');
  function apiBase(){return String(ls('flApiV','')||DEFAULT_API).replace(/\/+$/,'')}
  function pass(){return ls('flPassV','')}
  if(apiIn)apiIn.value=apiBase();
  function passHint(){if(passIn){passIn.value='';passIn.placeholder=pass()?'saved in this browser':'your board passcode'}}
  passHint();
  function api(path,body){
    var o={method:body?'POST':'GET',headers:{}};
    if(body){o.headers['Content-Type']='application/json';o.headers['X-Board-Passcode']=pass();o.body=JSON.stringify(body)}
    return fetch(apiBase()+path,o).then(function(r){return r.json().catch(function(){return {ok:false,error:'HTTP '+r.status}}).then(function(j){
      if(!r.ok&&!j.request){var e=new Error(j.error||('HTTP '+r.status));e.data=j;throw e}return j})});
  }
  function helperNote(t,bad){var n=$f('flApiNote');if(n){n.textContent=t;n.style.color=bad?'#ff7a82':'var(--dim)'}}
  function loadApi(){
    if(!apiBase())return Promise.reject(new Error('no helper address'));
    return api('/api/data?route='+encodeURIComponent(rs.value||'')+'&day='+encodeURIComponent(p.value||'')).then(function(d){
      apiOn=true;
      master=d.master||[];drawR();
      reqs=d.requests||[];drawReqs();
      insights=(d.insights||[]).map(function(r){return r.map(String)});
      hist=(d.history||[]).map(function(r){r=r.map(String);r[1]=r[1].toUpperCase();return r});
      onQuotes(d.quotes||[]);
      var u=d.usage||{};
      helperNote('Helper connected ('+(d.version||'?')+'). Flight searches today: '+(u.usedToday||0)+' of '+(u.dailyCap||'?')+' (Pacific day). '+(u.keepForHotels||80)+' SerpApi searches a month are always kept for hotels.'+(d.pausedUntil>Date.now()?' PAUSED until '+new Date(d.pausedUntil).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' Pacific after SerpApi refused a search.':''));
      $f('flHow').hidden=true;$f('flHowApi').hidden=false;
      return d;
    });
  }
  function pollApi(){clearTimeout(apiTimer);apiTimer=setTimeout(function(){if(!document.hidden&&!checking)loadApi().catch(function(){});pollApi()},120000)}
  [rs,p,rt].forEach(function(n){n.addEventListener('change',function(){if(apiOn)loadApi().catch(function(){})})});
  function progressBar(text,done,total,bad){
    var b=$f('flReqBar');b.textContent='';b.hidden=false;b.className='status'+(bad?' err':'');
    b.appendChild(document.createTextNode(text));
    if(total){var tr=el('div','','track');tr.style.cssText='height:6px;background:#222;margin-top:4px';var fl=el('div');fl.style.cssText='height:6px;background:var(--dn);width:'+Math.round(done/total*100)+'%';tr.appendChild(fl);b.appendChild(tr)}
  }
  function runCheck(route,day,ret,trips,pax,n){
    if(!pass()){progressBar('Type your board passcode under FLIGHT HELPER (bottom of this tab) and press Save first. Anyone can look at prices, but only you can start a check.',0,0,true);$f('flPass').focus();return}
    if(checking)return;
    var btn=$f('flRefresh');btn.disabled=true;checking=true;
    progressBar('Starting the check ('+n+' searches)…',0,n);
    var w=timeWin();
    api('/api/requests',{route:route,day:day,ret:ret,trips:trips,pax:pax,times:w?w.join(','):'any'}).then(function(j){
      if(j.reused){progressBar(j.message,1,1);return loadApi()}
      var id=j.request.id;
      function next(){
        return api('/api/requests/'+id+'/step',{}).then(function(s){
          var q=s.request||{};
          if(q.status==='error'||!s.ok){progressBar('Stopped: '+(q.progress||s.error||'error'),q.done_steps||0,q.searches||n,true);return loadApi()}
          progressBar(q.status==='done'?'✓ '+q.progress+'.':'Checking… '+q.progress,q.done_steps,q.searches);
          return loadApi().catch(function(){}).then(function(){if(q.status!=='done')return next()});
        });
      }
      return next();
    }).catch(function(e){progressBar('Not started: '+e.message,0,0,true)})
      .then(function(){btn.disabled=false;checking=false});
  }
  var saveBtn=$f('flApiSave');
  if(saveBtn)saveBtn.addEventListener('click',function(){
    var a=String(apiIn.value||'').trim().replace(/\/+$/,'');
    if(a&&!/^(https:\/\/[a-z0-9.-]+|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)(\/[^\s]*)?$/i.test(a)){helperNote('The address must start with https:// (for example https://ticker-flights.yourname.workers.dev).',true);return}
    lsSet('flApiV',a);
    var pw=String(passIn.value||'');
    if(pw)lsSet('flPassV',pw);
    passHint();
    if(!a){apiOn=false;helperNote('Helper address cleared.');return}
    helperNote('Checking the helper…');
    loadApi().then(function(){
      if(!pass())return;
      return api('/api/login',{}).then(function(){helperNote('Passcode OK. ↻ Refresh flight prices now starts checks right away.')})
        .catch(function(e){helperNote('Helper connected, but the passcode was refused: '+e.message,true)});
    }).catch(function(e){helperNote('Could not reach the helper: '+e.message,true)});
  });
  var forgetBtn=$f('flPassForget');
  if(forgetBtn)forgetBtn.addEventListener('click',function(){lsSet('flPassV','');passHint();helperNote('Passcode removed from this browser.')});
  function startSheet(){
    if(!self.claude){setMeta('View only · flight prices are on the private board');return}
    self.claude.use('mcp').then(function(m){
    if(!m){setMeta('View only · flight prices are on the private board');return}
    mcp=m;setMeta('Loading flight prices…');
    m.watchTool(GS,'get_values',{spreadsheetId:SHEET,range:'flight_master!A2:G'},function(ev){if(ev.type==='error')return;master=vals(ev.result);drawR();draw()},{refetchInterval:120000});
    m.watchTool(GS,'get_values',{spreadsheetId:SHEET,range:'flight_requests!A2:L'},function(ev){if(ev.type==='error')return;reqs=vals(ev.result).filter(function(r){return r[0]}).reverse();drawReqs()},{refetchInterval:30000});
    m.watchTool(GS,'get_values',{spreadsheetId:SHEET,range:'flight_insights!A2:K'},function(ev){if(ev.type==='error')return;insights=vals(ev.result).map(function(r){return r.map(String)});drawBuy()},{refetchInterval:120000});
    m.watchTool(GS,'get_values',{spreadsheetId:SHEET,range:'flight_price_history!A2:I'},function(ev){if(ev.type==='error')return;hist=vals(ev.result).map(function(r){r=r.map(String);r[1]=r[1].toUpperCase();return r});drawBuy()},{refetchInterval:120000});
    m.watchTool(GS,'get_values',{spreadsheetId:SHEET,range:'flight_quotes!A2:V'},function(ev){
      if(ev.type==='error'){setMeta('Could not read flight prices from your sheet');return}
      onQuotes(vals(ev.result))},{refetchInterval:60000});
    }).catch(function(){setMeta('View only · flight prices are on the private board')});
  }
  drawR();draw();
  // Helper first. If it isn't set up (or this page can't reach it), use the sheet like before.
  if(apiBase()){setMeta('Loading flight prices…');loadApi().then(pollApi).catch(function(e){helperNote('Could not reach the helper ('+e.message+'). Showing prices from the sheet instead, if this board can read it.',true);startSheet()})}
  else startSheet();
})();
