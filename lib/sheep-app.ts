export const sheepAppPath="/admin/ai-secretary/app";
export const sheepLoginTarget="sheep";
export function sheepLoginNext(value:unknown){return value===sheepLoginTarget?sheepAppPath:"/admin";}
export function sheepLoginUrl(error?:string,fromApp=false){const q=new URLSearchParams();if(error)q.set("error",error);if(fromApp)q.set("next",sheepLoginTarget);return "/admin/login"+(q.size?"?"+q.toString():"");}
export function sheepPath(path:string){return path===sheepAppPath||path===sheepAppPath+"/";}
export function matchingCapture(existing:{raw_text:string}|null,raw:string){return existing?.raw_text===raw;}
