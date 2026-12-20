// Recover only unambiguous official end calls from the two public broadcast channels.
export function parseHistory(messages,botId,poly){
 const records=new Map();
 for(const m of messages){if(m.author.id!==botId)continue;
 const lines=m.content.split('\n'), h=/^\*\*(Kalshi 15M|Polymarket 5M) • (UP|DOWN) • (LIVE|LOCKED|WON|LOST|AWAITING)\*\*$/.exec(lines[0]);
 if(!h||(h[1]==='Polymarket 5M')!==poly||lines.length!==3)continue;
 const ticker=lines[2].trim();if(!(poly?/^btc-updown-5m-\d+$/:/^KXBTC15M-[A-Z0-9-]+$/).test(ticker))continue;
 if(!/^(?:<@!?\d+>\s*)+$/.test(lines[1]))continue;
 for(const x of lines[1].matchAll(/<@!?(\d+)>/g)){
 const key=ticker+':'+x[1], at=m.editedTimestamp??m.createdTimestamp;
 const old=records.get(key);if(!old||at>old.at)records.set(key,{ticker,uid:x[1],direction:h[2]==='UP'?'yes':'no',at,created:m.createdTimestamp,messageId:m.id,channelId:m.channelId,displayStatus:h[3]});
 }
 }
 return [...records.values()];
}
export async function recoverHistory({g,s,botId,market,polyMarket,save}){
 let recovered=0;
 for(const [channelId,poly] of [['1581818542989508800',false],['1583267814574399538',true]]){
 const ch=await g.channels.fetch(channelId).catch(()=>null);if(!ch||ch.guildId!==g.id)continue;
 const messages=[];let before;
 do{const page=await ch.messages.fetch({limit:100,...(before?{before}:{})});if(!page.size)break;messages.push(...page.values());before=page.last().id;if(page.size<100)break;}while(true);
 const records=parseHistory(messages,botId,poly), cache=new Map();
 for(const x of records){try{if(!cache.has(x.ticker))cache.set(x.ticker,await (poly?polyMarket:market)(x.ticker));const mk=cache.get(x.ticker),close=Date.parse(mk.close_time);
 if(!Number.isFinite(close))continue;
 const resolved=close<=Date.now()&&['yes','no'].includes(mk.result)&&(poly||['settled','finalized'].includes(mk.status));
 s.groupPosts??={};const group=s.groupPosts[x.ticker]??={};const side=group[x.direction]??={};side[channelId]??=x.messageId;
 const existing=s.calls.find(c=>!c.practice&&c.kind==='end'&&c.market===x.ticker&&c.user===x.uid);if(existing){if(resolved&&existing.status==='pending'){existing.status=existing.direction===mk.result?'won':'lost';existing.result=mk.result;}if((existing.status==='won'||existing.status==='lost')&&x.displayStatus!==existing.status.toUpperCase()||existing.status==='pending'&&close<=Date.now()&&x.displayStatus!=='AWAITING')existing.groupDirty=true;save();continue;}
 if(s.calls.some(c=>!c.practice&&c.kind==='end'&&c.market===x.ticker&&c.user===x.uid))continue;
 s.calls.push({id:'history:'+g.id+':'+x.ticker+':'+x.uid,user:x.uid,market:x.ticker,kind:'end',direction:x.direction,initial:x.direction,initialUnknown:true,created:x.created,close,practice:false,revisions:0,status:resolved?(x.direction===mk.result?'won':'lost'):'pending',result:resolved?mk.result:undefined,historyRecovered:true,lockPosted:Date.now()>=close-(poly?90000:180000),groupDirty:true});
 s.resultPosts??={};if(resolved)s.resultPosts[x.ticker]??='historical-import';save();recovered++;
 }catch(e){console.warn('History settlement unavailable',x.ticker,e.message)}
 }
 console.log('History scan',channelId,'messages',messages.length,'candidate calls',records.length,'recovered so far',recovered);
 }
 return recovered;
}
