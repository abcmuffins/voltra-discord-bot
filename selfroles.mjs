import {Events, PermissionFlagsBits as P, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle} from 'discord.js';
const CHANNEL='1577871021271285893';
const groups=[
 {title:'✦ The Identity Check',desc:'Let the community know how to address you.',single:false,items:[['him','💙','Him',0x629af5],['her','🩷','Her',0xf49ac2],['they','💜','They',0xb58af1]]},
 {title:'🌎 Where You Rep',desc:'Find your people, wherever you’re from.',single:true,items:[['west','🌴','West Coast'],['mid','🌾','Mid West'],['central','🏙️','Central'],['east','🗽','East Coast']]},
 {title:'⚡ What’s Your Edge?',desc:'Everyone has a different way to play the market.',items:[['trader','📈','Trader',null,'Always watching the next move.'],['scalp','⚡','Scalper',null,'Quick entries. Quick exits.'],['sports','🏆','Sports',null,'From the charts to the scoreboard.'],['chart','📊','Chart Reader',null,'Every candle tells a story.']]},
 {title:'🐾 Earn Your Stripes',desc:'Every trader starts somewhere. Where are you in your journey?',single:true,items:[['noob','🐱','Noob',null,'Just a little kitty learning the market.'],['casual','🐯','Casual Trader',null,'Finding your rhythm, one trade at a time.'],['experienced','🦁','Experienced',null,'Seasoned in the market and confident in your strategy.']]},
 {title:'🥂 What’s Your Vibe?',desc:'Because life isn’t all about the charts.',items:[['rich','💸','$RICH$',null,'Big ambitions. Bigger energy.'],['vibin','🎧',"Vibin'",null,'Here for the people and the vibes.'],['beggar','🥺','Beggar',null,'Spare a dollar for the next round?']]}
];
const marker='VOLTRA • Identity panel v1';
export function selfRoles(client){
 let channel, roles=new Map(); const busy=new Set();
 const safe=(r,g)=>r&&!r.managed&&r.editable&&r.id!==g.id&&r.permissions.bitfield===0n&&!g.channels.cache.some(c=>c.permissionOverwrites?.cache.has(r.id));
 async function setup(){
  channel=await client.channels.fetch(CHANNEL); if(!channel?.guild||!channel.isTextBased()||channel.isThread())throw Error('Identity channel unavailable');
  const g=channel.guild; await g.roles.fetch(); await g.channels.fetch(); const me=await g.members.fetchMe();
  if(!me.permissions.has(P.ManageRoles)||!channel.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory]))throw Error('Identity panel missing permissions');
  // Reuse only harmless, unambiguous cosmetic roles; never reuse training role.
  for(const group of groups)for(const [key,emoji,name,color] of group.items){
   const matches=g.roles.cache.filter(r=>r.name.toLowerCase()===name.toLowerCase());
   let r=matches.size===1?matches.first():null;
   if(matches.size&&!safe(r,g))throw Error(`Unsafe or ambiguous existing role: ${name}; resolve before setup`);
   if(!r)r=await g.roles.create({name,permissions:[],...(color?{color:color}:{}),reason:'VOLTRA cosmetic self-role panel'});
   roles.set(key,r.id);
  }
  const embed=new EmbedBuilder().setColor(0xb58af1).setTitle('⚡ VOLTRA | Define your identity').setDescription('Your identity. Your crew. Your vibe.').setFooter({text:marker});
  const components=[];
  for(const group of groups){embed.addFields({name:group.title,value:group.desc+'\n'+group.items.map(([k,e,n,c,d])=>`${e} **${k==='chart'?'Chart Reader':n}**${d?' — '+d:''}`).join('\n')});components.push(new ActionRowBuilder().addComponents(group.items.map(([k,e,n])=>new ButtonBuilder().setCustomId('voltra-role:'+k).setEmoji(e).setLabel(k==='chart'?'Chart Reader':n).setStyle(ButtonStyle.Secondary))));}
  embed.addFields({name:'Make it yours',value:'Select to equip. Select again to remove.\nVOLTRA · Different styles. One community.'});
  let before, found; do {const page=await channel.messages.fetch({limit:100,...(before?{before}:{})});found=page.find(m=>m.author.id===client.user.id&&m.embeds.some(e=>e.footer?.text===marker));if(found||page.size<100)break;before=page.last().id;}while(before);
  const payload={embeds:[embed],components,allowedMentions:{parse:[]}}; if(found)await found.edit(payload);else await channel.send(payload); console.log('VOLTRA identity panel ready',CHANNEL);
 }
 client.once(Events.ClientReady,()=>setup().catch(e=>console.error('VOLTRA identity setup:',e.message)));
 return async function handle(i){
  if(!i.isButton()||!i.customId.startsWith('voltra-role:'))return false;
  await i.deferReply({flags:64});const key=i.customId.slice(12),group=groups.find(x=>x.items.some(y=>y[0]===key));
  if(!channel||i.channelId!==CHANNEL||i.guildId!==channel.guild.id||!group||!roles.has(key)){await i.editReply('Role panel is not ready.');return true;}
  if(busy.has(i.user.id)){await i.editReply('Please wait for your previous selection.');return true;}busy.add(i.user.id);
  try{const g=channel.guild;await g.roles.fetch();await g.channels.fetch();const m=await g.members.fetch({user:i.user.id,force:true});const r=g.roles.cache.get(roles.get(key));if(!safe(r,g))throw Error('Role is no longer safe to assign.');
   if(m.roles.cache.has(r.id)){await m.roles.remove(r);await i.editReply(`Removed **${r.name}**.`);}else{if(group.single){const others=group.items.map(x=>g.roles.cache.get(roles.get(x[0]))).filter(x=>x&&x.id!==r.id&&m.roles.cache.has(x.id));if(others.some(x=>!safe(x,g)))throw Error('Existing selection needs admin review.');if(others.length)await m.roles.remove(others);}await m.roles.add(r);await i.editReply(`Added **${r.name}**.`);}
  }catch(e){console.error('VOLTRA identity selection:',e.message);await i.editReply('Unable to change role. Please contact a moderator.');}finally{busy.delete(i.user.id);}return true;
 };
}
