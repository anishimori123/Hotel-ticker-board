/* Airline Ticker tab and the Hotels | Airline Ticker switch (v0.11.0). */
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
  function el(tag,txt,cls){var n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n}
  function $f(id){return document.getElementById(id)}
  function esc(s){return String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim()}
  function matches(col,name){var n=' '+esc(name)+' ',al=ALIAS[esc(col)]||[esc(col)];
    for(var i=0;i<al.length;i++){if(n.indexOf(' '+al[i]+' ')>=0)return true}return false}
  function safeUrl(u){return /^https:\/\/[^\s"'<>]+$/.test(u||'')?u:''}
  function money(n){return '$'+Math.round(n).toLocaleString('en-US')}
  var COLS=['quote_id','observed_at','source','route_id','depart_date','cabin','airline','flight_numbers','stops','duration_min','depart_time','arrive_time','cash_usd','currency','price_level','booking_url','status','notes','run_id','collector'];
  function toObj(r){var o={};COLS.forEach(function(c,i){o[c]=r[i]==null?'':String(r[i])});o.cash=parseFloat(o.cash_usd);return o}
  function allRoutes(){
    var m=master.filter(function(r){return r[0]&&String(r[4]||'Yes').toLowerCase()!=='no'}).map(function(r){return String(r[0]).toUpperCase()});
    var all=m.concat(routes.filter(function(r){return m.indexOf(r)<0}));
    return all.filter(function(r){return hiddenR.indexOf(r)<0});
  }
  var rs=$f('flRoute');
  function drawR(sel){var cur=sel||rs.value||ls('flRouteSel','');rs.textContent='';
    allRoutes().forEach(function(r){var o=el('option',r.replace('-',' → '));o.value=r;rs.appendChild(o)});
    if(cur&&allRoutes().indexOf(cur)>=0)rs.value=cur;}
  rs.addEventListener('change',function(){lsSet('flRouteSel',rs.value);draw()});
  function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  $f('flRouteAdd').addEventListener('click',function(){
    var a=$f('flFromAp'),b=$f('flToAp');
    var x=a.value.trim().toUpperCase(),y=b.value.trim().toUpperCase();
    if(!/^[A-Z]{3}$/.test(x)||!/^[A-Z]{3}$/.test(y)||x===y){a.focus();return}
    var r=x+'-'+y;hiddenR=hiddenR.filter(function(h){return h!==r});lsSet('flHiddenRoutes',hiddenR);
    var inMaster=master.some(function(m){return String(m[0]).toUpperCase()===r});
    if(routes.indexOf(r)<0){routes.push(r);lsSet('flRoutes',routes)}
    if(mcp&&!inMaster){
      mcp.callTool(GS,'append_values',{spreadsheetId:SHEET,range:'flight_master!A1',values:[[r,x,y,'economy,premium_economy,business,first','Yes',today(),'Added from the board']]})
        .then(function(){master.push([r,x,y,'','Yes']);setMeta('Route '+x+' → '+y+' saved to your sheet.')})
        .catch(function(){setMeta('Could not save the route to the sheet. It is saved in this browser.')});
    }
    drawR(r);lsSet('flRouteSel',r);a.value='';b.value='';draw();
  });
  $f('flRouteDel').addEventListener('click',function(){
    if(allRoutes().length<2)return;var r=rs.value;
    routes=routes.filter(function(x){return x!==r});lsSet('flRoutes',routes);
    hiddenR.push(r);lsSet('flHiddenRoutes',hiddenR);drawR();draw();
    setMeta('Hid '+r.replace('-',' → ')+' on this board. To stop its price checks too, set track to No in the flight_master tab.');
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
  function latestPair(list){ // newest and the one before, by observed_at
    list.sort(function(a,b){return a.observed_at<b.observed_at?1:a.observed_at>b.observed_at?-1:0});
    var newest=list[0],prev=null;
    for(var i=1;i<list.length;i++){if(list[i].run_id!==newest.run_id){prev=list[i];break}}
    return [newest,prev];
  }
  function draw(){
    var h=$f('flHead'),b=$f('flBody'),route=rs.value,day=p.value,cpp=parseFloat(ur.value)||1;
    h.textContent='';b.textContent='';
    h.appendChild(el('th','CABIN'));
    air.forEach(function(a,i){
      var th=el('th'),site=SITE[esc(a)];
      if(site){var l=el('a',a.toUpperCase());l.href=site;l.target='_blank';l.rel='noopener';l.style.color='var(--amb)';l.title='Open '+a+"'s website";th.appendChild(l)}
      else th.appendChild(document.createTextNode(a.toUpperCase()));
      var x=el('button','×');x.type='button';x.setAttribute('aria-label','Remove '+a);
      x.style.cssText='min-height:20px;padding:0 5px;font-size:12px;background:none;border:0;color:var(--dim)';
      x.addEventListener('click',function(){air.splice(i,1);lsSet('flAirlines',air);draw()});
      th.appendChild(x);h.appendChild(th);
    });
    var forRoute=quotes.filter(function(q){return q.route_id.toUpperCase()===route&&q.status==='ok'&&q.cash>0});
    var forDay=forRoute.filter(function(q){return q.depart_date===day});
    CABINS.forEach(function(c){
      var tr=el('tr');tr.appendChild(el('td',c[1]));
      air.forEach(function(a){
        var td=el('td'),list=forDay.filter(function(q){return q.cabin===c[0]&&matches(a,q.airline)});
        if(!list.length){td.textContent='—';tr.appendChild(td);return}
        var pr=latestPair(list),q=pr[0],prev=pr[1];
        var top=el('div');var cash=el('b',money(q.cash));cash.style.color='var(--ink)';top.appendChild(cash);
        if(prev&&prev.cash>0&&prev.cash!==q.cash){var arw=el('b',q.cash<prev.cash?' ▼':' ▲',q.cash<prev.cash?'dn':'up');arw.title='Last check: '+money(prev.cash);top.appendChild(arw)}
        td.appendChild(top);
        var pts=el('div','≈'+Math.round(q.cash/(cpp/100)).toLocaleString('en-US')+' pts');pts.style.cssText='color:var(--blue);font-size:12px';
        pts.title='Chase points through Chase Travel at '+cpp+' ¢/pt';td.appendChild(pts);
        var info=el('div',(q.stops==='0'?'nonstop':q.stops+' stop'+(q.stops==='1'?'':'s'))+(q.depart_time?' · '+q.depart_time:''));info.style.cssText='font-size:11px;color:var(--dim)';
        info.title=(q.airline+' '+q.flight_numbers+' · checked '+q.observed_at).trim();td.appendChild(info);
        var url=safeUrl(q.booking_url);
        if(url){var bl=el('a','Buy ↗');bl.href=url;bl.target='_blank';bl.rel='noopener';bl.style.fontSize='12px';bl.title='Opens this search on Google Flights. Pick the flight and buy it there yourself.';td.appendChild(bl)}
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
    else dl.textContent='No saved prices for '+route.replace('-',' → ')+' in this date range yet.';
    $f('flCmd').textContent='run the flight check '+route+' '+day;
  }
  function vals(r){var p=r&&r.payload;return (p&&(p.values||(p.content&&p.content.values)))||[]}
  drawR();draw();
  if(self.claude){self.claude.use('mcp').then(function(m){
    if(!m){setMeta('View only · flight prices are on the private board');return}
    mcp=m;setMeta('Loading flight prices…');
    m.watchTool(GS,'get_values',{spreadsheetId:SHEET,range:'flight_master!A2:G'},function(ev){if(ev.type==='error')return;master=vals(ev.result);drawR();draw()},{refetchInterval:120000});
    m.watchTool(GS,'get_values',{spreadsheetId:SHEET,range:'flight_quotes!A2:T'},function(ev){
      if(ev.type==='error'){setMeta('Could not read flight prices from your sheet');return}
      quotes=vals(ev.result).map(toObj);
      var last=quotes.reduce(function(m,q){return q.observed_at>m?q.observed_at:m},'');
      setMeta(quotes.length?quotes.length+' flight prices saved · last check '+(last?new Date(last).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' Pacific':'?'):'No flight prices saved yet');
      draw()},{refetchInterval:60000});
  }).catch(function(){setMeta('View only · flight prices are on the private board')})}
  else setMeta('View only · flight prices are on the private board');
})();
