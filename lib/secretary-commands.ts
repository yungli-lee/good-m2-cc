// Only whole-message commands are queries; ordinary speech remains a private record.
export type SecretaryCommand="help"|"today"|"todo"|"report";
export const secretaryName="小羊";
export const secretaryNickname="小羊咩咩";
export function secretaryCommand(text:string):SecretaryCommand|null{
 const t=text.trim().replace(/\s+/g,"").replace(/[，、。！？：,!?：:]$/,"").replace(/^小羊咩咩/,"小羊").replace(/^小羊[，、：,:]/,"小羊");
 if(t==="小羊"||t==="小羊幫助"||t==="小羊功能")return "help";
 if(["小羊今日行程","小羊今天行程","小羊今日簡報","小羊今天簡報"].includes(t))return "today";
 if(["小羊待辦","小羊待辦事項"].includes(t))return "todo";
 if(["小羊回報","小羊回報清單"].includes(t))return "report";
 return null;
}
export const helpText="我是小羊，也可以叫我小羊咩咩，您的個人 AI 秘書。\n\n可直接傳送文字、網址、照片、檔案，也可以傳送：\n小羊 今日行程\n小羊 待辦\n小羊 回報\n\n一般口述紀錄會先安全存入私人收件匣。";
export function briefingDate(now:Date){
 const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
 const midnight=new Date(day+"T00:00:00+08:00").getTime();
 if(!Number.isFinite(midnight))throw Error("invalid_date");
 const next=new Date(midnight+86400000);
 return {day,start:new Date(midnight).toISOString(),end:next.toISOString(),tomorrow:new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"}).format(next),tomorrowEnd:new Date(midnight+172800000).toISOString()};
}
