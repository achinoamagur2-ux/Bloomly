/* Bloomly web: conexión directa con Google Calendar (OAuth en el navegador). */
(function(){
  var ID=window.BLOOMLY_GOOGLE_CLIENT_ID;
  if(!ID||window.BroteApp){window.GC=null;return}
  var K='bloomly-gcal',SC='https://www.googleapis.com/auth/calendar.events',API='https://www.googleapis.com/calendar/v3/calendars/primary/events';
  var base=location.origin+location.pathname.replace(/index\.html$/,'');
  function load(){try{return JSON.parse(localStorage.getItem(K)||'null')||{}}catch(e){return{}}}
  function save(o){try{localStorage.setItem(K,JSON.stringify(o))}catch(e){}}
  var st=load(),back=false,err='';
  if(location.hash.length>1){
    var h=new URLSearchParams(location.hash.slice(1));
    if(h.get('state')&&h.get('state')===sessionStorage.getItem(K+'-state')){
      if(h.get('access_token')){st.tok=h.get('access_token');st.exp=Date.now()+(+h.get('expires_in')||3600)*1000-60000;st.on=true;save(st);back=true}
      else if(h.get('error'))err=h.get('error');
      sessionStorage.removeItem(K+'-state');
      history.replaceState(null,'',location.pathname+location.search);
    }
  }
  function valid(){return !!(st.tok&&st.exp>Date.now())}
  function lost(){st.tok=null;save(st);try{window.GC&&GC.onLost&&GC.onLost()}catch(e){}}
  function call(url,opt){
    if(!valid()){lost();return Promise.reject(new Error('expired'))}
    opt=opt||{};opt.headers=Object.assign({Authorization:'Bearer '+st.tok},opt.headers||{});
    return fetch(url,opt).then(function(r){if(r.status===401){lost();throw new Error('401')}if(!r.ok)throw new Error(r.status);return r.json()});
  }
  function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  window.GC={
    web:true,justBack:back,error:err,
    ok:valid,
    wasOn:function(){return !!st.on},
    askCalendar:function(){
      var s=Math.random().toString(36).slice(2)+Date.now().toString(36);sessionStorage.setItem(K+'-state',s);
      var q=new URLSearchParams({client_id:ID,redirect_uri:base,response_type:'token',scope:SC,include_granted_scopes:'true',state:s});
      if(st.on)q.set('prompt','none');
      location.href='https://accounts.google.com/o/oauth2/v2/auth?'+q.toString();
    },
    logout:function(){var t=st.tok;st={};save(st);if(t)fetch('https://oauth2.googleapis.com/revoke?token='+encodeURIComponent(t),{method:'POST'}).catch(function(){})},
    calendarEvents:function(days){
      var a=new Date(),b=new Date(Date.now()+days*864e5);
      var q=new URLSearchParams({timeMin:a.toISOString(),timeMax:b.toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'60'});
      return call(API+'?'+q.toString()).then(function(j){
        return JSON.stringify((j.items||[]).filter(function(e){return e.status!=='cancelled'}).map(function(e){
          var all=!!(e.start&&e.start.date),p=all?e.start.date.split('-'):null;
          return{id:e.id,title:e.summary||'',allDay:all,begin:all?new Date(+p[0],p[1]-1,+p[2]).getTime():new Date(e.start.dateTime).getTime(),cal:'Google Calendar'}}));
      }).catch(function(){return '[]'});
    },
    calendarAdd:function(json){
      var o=JSON.parse(json),p=o.date.split('-'),n=new Date(+p[0],p[1]-1,+p[2]+1);
      return call(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({summary:o.title,start:{date:o.date},end:{date:ymd(n)}})})
        .then(function(e){return e.id||''}).catch(function(){return ''});
    }
  };
})();
