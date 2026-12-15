// Run as an administrator. Never distribute the service role key to the browser.
import {createCloudinaryLibrary} from '../workers/cloudinary-library.js';
const env=process.env, origin=new URL(env.SUPABASE_URL||'');
if(origin.protocol!=='https:'||!origin.hostname.endsWith('.supabase.co')||origin.pathname!=='/'||!env.SUPABASE_SERVICE_ROLE_KEY)throw Error('Configure trusted Supabase URL and service role key');
const lib=createCloudinaryLibrary(env);
let count=0;
for(const kind of ['stickers','icons']){
 let cursor;const seen=new Set();
 do{
  const page=await lib.list(kind,{cursor});
  const rows=page.items.map(a=>({id:a.id,kind,title:a.title,tier:a.tier,keywords:a.tags.join(' '),url:a.url,published:true}));
  if(rows.length){
   const r=await fetch(origin.origin+'/rest/v1/creative_library_assets?on_conflict=id',{method:'POST',headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(rows),redirect:'error'});
   if(!r.ok)throw Error('Catalog sync failed ('+r.status+')');
   count+=rows.length;
  }
  cursor=page.cursor||undefined;if(cursor&&seen.has(cursor))throw Error('Repeated Cloudinary cursor');if(cursor)seen.add(cursor);
 }while(cursor);
}
console.log('Indexed '+count+' approved assets. Existing catalog entries retained; unpublish explicitly.');
