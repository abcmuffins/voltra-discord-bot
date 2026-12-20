export function notifications({client,db,caller,poly,voice,eligible,round,polyRound,btn,row,ButtonStyle,challenge,call,post,audit}){
 const live=new Map(), messages=new Map(); let busy=false;
 const key=(g,u,t)=>`${g.id}:${u}:${t}`;
 async function clear(g,u,t){const k=key(g,u,t),v=messages.get(k);if(v){messages.delete(k);await v.msg.delete().catch(()=>{});}}
 async function send(g,m,t,deadline,payload){const k=key(g,m.id,t);if(messages.has(k))return;try{const msg=await m.send(payload);messages.set(k,{msg,deadline,g,u:m.id,t});}catch(e){console.warn('DM unavailable',m.id,e.code);}}
 async function tick(){if(busy||!client.isReady())return;busy=true;try{
 for(const v of [...messages.values()])if(v.deadline<=Date.now())await clear(v.g,v.u,v.t);
 const markets=await Promise.allSettled([round(),polyRound()]);
 for(const g of client.guilds.cache.values()){const s=db.guild(g.id);s.dmChoices??={};
 for(const [k,v] of Object.entries(s.dmChoices))if(v.until+86400000<Date.now())delete s.dmChoices[k];
 for(const [uid,x] of Object.entries(s.sessions)){const m=await g.members.fetch(uid).catch(()=>null);if(!m||!(caller(m)||poly(m)))continue;
 x.skips??={};x.prompted??={};
 for(const [t,v] of Object.entries(x.prompted)){if(v.lock>Date.now())continue;delete x.prompted[t];if(v.lock<(x.activitySince??x.verified??0))continue;const k=uid+'|'+t;const submitted=s.calls.some(c=>c.user===uid&&c.market===t&&c.kind==='end'&&!c.practice);if(submitted){x.skips[v.p]=0;}else if(!s.dmChoices[k]?.skip){x.recheck=true;} }
 if(x.recheck){await send(g,m,'checkin',Date.now()+86400000,{content:'⚠️ VOLTRA • Activity verification required.',components:[row(btn(`n:${g.id}:${uid}:checkin`,'Check in now'))]});for(const v of [...messages.values()])if(v.g.id===g.id&&v.u===uid&&v.t!=='checkin')await clear(g,uid,v.t);}
 if(!eligible(m,x))continue;
 for(let j=0;j<2;j++){const p=j===1;if(!(p?poly(m):caller(m))||markets[j].status!=='fulfilled')continue;const mk=markets[j].value,close=Date.parse(mk.close_time),lock=close-(p?90000:180000),t=mk.ticker;if(!t||!['active','open'].includes(mk.status)||!(lock>Date.now()))continue;
 live.set(key(g,uid,t),{mk,p,lock});const k=uid+'|'+t;if(s.dmChoices[k]||s.calls.some(c=>c.user===uid&&c.market===t&&c.kind==='end'&&!c.practice)){await clear(g,uid,t);continue;}
 await send(g,m,t,lock,{content:`⚡ **VOLTRA • ${p?'POLYMARKET 5M':'KALSHI 15M'}**\n${mk.title}\nCall deadline <t:${Math.floor(lock/1000)}:R>\nPrice to beat: ${mk.floor_strike??mk.strike_price??'Unavailable'}`,components:[row(btn(`n:${g.id}:${uid}:yes:${t}`,'UP').setStyle(ButtonStyle.Success),btn(`n:${g.id}:${uid}:no:${t}`,'DOWN').setStyle(ButtonStyle.Danger),btn(`n:${g.id}:${uid}:skip:${t}`,'Skip'))]});if(messages.has(key(g,uid,t)))x.prompted[t]={lock,p};
 }
 }db.save();}for(const [k,v] of live)if(v.lock<=Date.now())live.delete(k);
 }catch(e){console.error('DM notifications',e.message)}finally{busy=false;}}
 async function handle(i){await i.deferUpdate();const [,gid,uid,op,t]=i.customId.split(':');if(uid!==i.user.id)throw Error('Access denied');const g=client.guilds.cache.get(gid);if(!g)throw Error('Server unavailable');const m=await g.members.fetch({user:uid,force:true}),s=db.guild(gid);if(!(caller(m)||poly(m)))throw Error('Caller role required');
 if(op==='checkin'){const x=s.sessions[uid]??={verified:0,last:Date.now()};return i.editReply(challenge(g,m,x));}
 const p=t.startsWith('btc-updown-5m-');if(!(p?poly(m):caller(m)))throw Error('Caller role required');const mk=await(p?polyRound():round()),close=Date.parse(mk.close_time),lock=close-(p?90000:180000);if(mk.ticker!==t||!['active','open'].includes(mk.status)||lock<=Date.now())throw Error('Round locked or changed');
 s.dmChoices??={};const k=uid+'|'+t,prior=s.calls.find(c=>c.user===uid&&c.market===t&&c.kind==='end'&&!c.practice);
 if(op==='skip'){if(!eligible(m,s.sessions[uid]))throw Error('Check in first');if(s.dmChoices[k])throw Error('Already responded');if(prior)throw Error('Call already submitted');s.dmChoices[k]={until:close,skip:true};const x=s.sessions[uid];x.skips??={};x.skips[p]=(x.skips[p]??0)+1;if(x.skips[p]>=3)x.recheck=true;db.save();await clear(g,uid,t);return;}
 if(!eligible(m,s.sessions[uid]))throw Error('Check in first');if(!['yes','no','revyes','revno'].includes(op))throw Error('Invalid direction');if(s.dmChoices[k]?.skip)throw Error('Round skipped');if(prior&&!op.startsWith('rev'))throw Error('Call already submitted');if(op.startsWith('rev')&&(!prior||prior.direction===op.slice(3)))throw Error('Invalid revision');if(!p&&!prior&&s.calls.filter(c=>c.market===t&&c.kind==='end'&&!c.practice).length>=3)throw Error('Three Kalshi caller slots occupied');
 const c=call(s,{user:uid,market:t,direction:op.replace(/^rev/,''),close,lockMs:p?90000:180000});c.strike=mk.floor_strike??mk.strike_price??null;s.dmChoices[k]={until:close};s.sessions[uid].skips??={};s.sessions[uid].skips[p]=0;c.groupDirty=true;audit(s,'call',uid,c.id);await post(g,s,c);await clear(g,uid,t);if(!c.revisions&&Date.now()<lock){await send(g,m,t+'-revision',lock,{content:`✅ ${p?'Polymarket':'Kalshi'} ${c.direction==='yes'?'UP':'DOWN'} recorded. One revision available.`,components:[row(btn(`n:${gid}:${uid}:rev${c.direction==='yes'?'no':'yes'}:${t}`,`Revise to ${c.direction==='yes'?'DOWN':'UP'}`))]});}else await clear(g,uid,t+'-revision');
 }
 setInterval(tick,10000).unref();return {handle,clear};
}
