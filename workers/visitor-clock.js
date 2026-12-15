// Runs in front of scriptless profiles only. Asset and API routes have priority.
import {localize} from '../domains/gateway.js';
export default {
 async fetch(request){
  const url=new URL(request.url);
  const page=await fetch(request);
  if(request.method!=='GET'||url.hostname!=='paperstish.online'||!/^\/[a-z0-9_-]{3,30}\/?$/i.test(url.pathname))return page;
  return localize(page,request.headers.get('X-PaperStish-Visitor-Zone')||request.cf?.timezone);
 }
};
