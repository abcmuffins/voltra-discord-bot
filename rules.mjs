import {Events, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits as P} from 'discord.js';
const CHANNEL='1581818524895285480', ROLE='1581818519648079892', ID='voltra-rules:accept:1';
export function rulesGate(client,db){
 let channel, messageId; const busy=new Set();
 async function setup(){
  channel=await client.channels.fetch(CHANNEL); if(!channel?.guild||!channel.isTextBased()||channel.isThread())throw Error('Rules channel unavailable');
  const g=channel.guild, me=await g.members.fetchMe(), role=await g.roles.fetch(ROLE);
  if(!role?.editable||role.managed||role.permissions.has(P.Administrator)||!me.permissions.has(P.ManageRoles)||!channel.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory]))throw Error('Rules role or channel permissions invalid');
  const embed=new EmbedBuilder().setColor(0xb68ae8).setTitle('Welcome to V O L T R A').setDescription('Different styles. One community.\n\nBefore entering, please read and acknowledge our community guidelines.').addFields(
   {name:'01 — Follow Discord’s Policies',value:'All members must comply with Discord’s [Terms of Service](https://discord.com/terms) and [Community Guidelines](https://discord.com/guidelines). Violations may result in moderation action, removal from VOLTRA or reporting to Discord when appropriate.'},
   {name:'02 — Respect the community',value:'Treat all members with respect. Harassment, discrimination and unnecessary drama will not be tolerated.'},
   {name:'03 — Keep it clean',value:'No spam, scams, unsolicited advertising or unauthorized promotions.'},
   {name:'04 — Stay on topic',value:'Use the appropriate channels for calls, market discussions and social conversations.'},
   {name:'05 — Respect the team',value:'Follow staff instructions and address disputes through support channels.'},
   {name:'06 — Trade responsibly',value:'Never pressure members into financial decisions. Misleading claims and guaranteed profit promises are prohibited.'},
   {name:'⚠ Risk & Responsibility',value:'Market predictions, signals, calls and discussions are for informational and educational purposes only and do not constitute financial advice.\n\n**Your money. Your decisions. Your responsibility.**\n\nTrading involves risk, including loss of your entire investment. You are responsible for evaluating and making your own financial decisions.\n\nBy accepting below, you acknowledge these risks and agree to follow the community rules.'});
  const payload={embeds:[embed],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(ID).setLabel('I Accept & Enter VOLTRA').setEmoji('✅').setStyle(ButtonStyle.Success))],allowedMentions:{parse:[]}};
  let before;const found=[];do{const page=await channel.messages.fetch({limit:100,...(before?{before}:{})});for(const m of page.values())if(m.author.id===client.user.id&&m.components.some(row=>row.components.some(c=>c.customId===ID)))found.push(m);if(page.size<100)break;before=page.last().id;}while(before);
  const msg=found.length?await found[0].edit(payload):await channel.send(payload);messageId=msg.id;for(const m of found.slice(1))await m.delete();console.log('VOLTRA rules ready',CHANNEL);
 }
 client.once(Events.ClientReady,()=>setup().catch(e=>console.error('VOLTRA rules setup:',e.message)));
 return async i=>{if(!i.isButton()||i.customId!==ID)return false;await i.deferReply({flags:64});if(!channel||i.channelId!==CHANNEL||i.guildId!==channel.guild.id||i.message.id!==messageId){await i.editReply('Rules panel is not ready.');return true;}if(busy.has(i.user.id)){await i.editReply('Please wait.');return true;}busy.add(i.user.id);try{const g=channel.guild,role=await g.roles.fetch(ROLE),m=await g.members.fetch({user:i.user.id,force:true});if(!role?.editable||role.managed||role.permissions.has(P.Administrator))throw Error('Verification role unavailable');const s=db.guild(g.id);s.ruleAcceptances??={};s.ruleAcceptances[m.id]={at:Date.now(),version:2};db.save();await m.roles.add(role,'VOLTRA rules accepted');if(s.config.unverifiedrole&&s.config.unverifiedrole!==ROLE&&m.roles.cache.has(s.config.unverifiedrole))await m.roles.remove(s.config.unverifiedrole);await i.editReply('Welcome to VOLTRA! Your rules acceptance has been recorded and your member role assigned.');}catch(e){console.error('VOLTRA verification:',e.message);await i.editReply('Unable to complete verification. Please contact a moderator.');}finally{busy.delete(i.user.id);}return true;};
}
