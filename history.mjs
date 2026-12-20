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
 const old=records.get(key);if(!old||at>old.at)records.set(key,{ticker,uid:x[1],direction:h[2]==='UP'?'yes':'no',at,created:m.createdTimestamp});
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
 for(const x of records){if(s.calls.some(c=>!c.practice&&c.kind==='end'&&c.market===x.ticker&&c.user===x.uid))continue;
 try{if(!cache.has(x.ticker))cache.set(x.ticker,await (poly?polyMarket:market)(x.ticker));const mk=cache.get(x.ticker),close=Date.parse(mk.close_time);
 if(!Number.isFinite(close)||close>Date.now()||!['yes','no'].includes(mk.result)||(!poly&&!['settled','finalized'].includes(mk.status)))continue;
 if(s.calls.some(c=>!c.practice&&c.kind==='end'&&c.market===x.ticker&&c.user===x.uid))continue;
 s.calls.push({id:'history:'+g.id+':'+x.ticker+':'+x.uid,user:x.uid,market:x.ticker,kind:'end',direction:x.direction,initial:x.direction,initialUnknown:true,created:x.created,close,practice:false,revisions:0,status:x.direction===mk.result?'won':'lost',result:mk.result,historyRecovered:true,lockPosted:true});
 s.resultPosts??={};s.resultPosts[x.ticker]??='historical-import';save();recovered++;
 }catch(e){console.warn('History settlement unavailable',x.ticker,e.message)}
 }
 console.log('History scan',channelId,'messages',messages.length,'candidate calls',records.length,'recovered so far',recovered);
 }
 return recovered;
}
