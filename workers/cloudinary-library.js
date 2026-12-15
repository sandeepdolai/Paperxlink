// Cloudinary official library adapter. Server only. Never expose credentials or raw API errors.
const ROOT='paper-stish/library';
const FORMATS=new Set(['png','jpg','jpeg','webp','gif']);
const tierTags=['paperstish-free','paperstish-plus'];
const folderFor=kind=>{if(!['stickers','icons'].includes(kind))throw Error('Invalid library');return ROOT+'/'+kind};
const cleanTag=t=>typeof t==='string'&&/^[a-z0-9][a-z0-9 -]{0,39}$/.test(t);
export function createCloudinaryLibrary(env,fetcher=fetch){
 const name=env.CLOUDINARY_CLOUD_NAME,key=env.CLOUDINARY_API_KEY,secret=env.CLOUDINARY_API_SECRET;
 if(!/^[a-zA-Z0-9_-]+$/.test(name||'')||!key||!secret)throw Error('Cloudinary library not configured');
 const origin='https://api.cloudinary.com/v1_1/'+name;
 const auth='Basic '+btoa(key+':'+secret);
 async function call(path,body,json=false){
  const response=await fetcher(origin+path,{method:'POST',headers:{Authorization:auth,...(json?{'Content-Type':'application/json'}:{})},body:json?JSON.stringify(body):body,redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Object.assign(Error('Cloudinary library request failed'),{status:response.status});
  return response.json();
 }
 function normalize(asset,kind){
  if(asset.asset_folder!==folderFor(kind)||asset.resource_type!=='image'||asset.type!=='upload'||!FORMATS.has(asset.format)||typeof asset.asset_id!=='string'||!asset.asset_id)return null;
  const tags=Array.isArray(asset.tags)?asset.tags:[];
  const tiers=tierTags.filter(t=>tags.includes(t));
  if(tiers.length!==1)return null;
  let url;try{url=new URL(asset.secure_url)}catch{return null}
  if(url.origin!=='https://res.cloudinary.com'||url.username||url.password||!url.pathname.startsWith('/'+name+'/image/upload/')||url.search||url.hash)return null;
  return {id:asset.asset_id,publicId:asset.public_id,kind,title:String(asset.display_name||asset.filename||asset.public_id||'').slice(0,160),tier:tiers[0]==='paperstish-free'?'free':'plus',tags:tags.filter(t=>cleanTag(t)&&!t.startsWith('paperstish-')),url:url.href,width:asset.width,height:asset.height,published:tags.includes('paperstish-published')};
 }
 async function list(kind,{cursor}={}){
  const folder=folderFor(kind);
  if(cursor!==undefined&&(typeof cursor!=='string'||cursor.length>2048))throw Error('Invalid cursor');
  const data=await call('/resources/search',{expression:'asset_folder:"'+folder+'" AND resource_type:image AND type:upload AND tags=paperstish-published',with_field:['tags'],max_results:100,...(cursor?{next_cursor:cursor}:{})},true);
  if(!Array.isArray(data.resources))throw Error('Invalid Cloudinary response');
  return {items:data.resources.map(a=>normalize(a,kind)).filter(a=>a?.published),cursor:data.next_cursor||null};
 }
 // The caller MUST authenticate a library administrator before calling upload.
 // Files are staged, not discoverable by the public catalog until separately reviewed.
 async function upload(kind,{file,title,tier,tags=[]}){
  const folder=folderFor(kind);
  if(!(file instanceof Blob)||file.size<12||file.size>10*1024*1024||!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))throw Error('Invalid image');
  const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const png=b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10;
  const jpg=b[0]===255&&b[1]===216&&b[2]===255;
  const gif=String.fromCharCode(...b.slice(0,6)).match(/^GIF8[79]a$/);
  const webp=String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';
  if(!({'image/png':png,'image/jpeg':jpg,'image/gif':gif,'image/webp':webp}[file.type]))throw Error('Image content does not match format');
  if(typeof title!=='string'||!title.trim()||title.length>160||!['free','plus'].includes(tier)||!Array.isArray(tags)||tags.length>40||tags.some(t=>!cleanTag(t)||t.startsWith('paperstish-')))throw Error('Invalid asset metadata');
  const body=new FormData();
  body.set('file',file,'asset.'+({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'}[file.type]));
  body.set('asset_folder',folder);body.set('public_id','paperstish-library-'+crypto.randomUUID());body.set('display_name',title.trim());body.set('overwrite','false');body.set('allowed_formats','png,jpg,jpeg,webp,gif');body.set('tags',[...new Set(tags),'paperstish-'+tier,'paperstish-draft'].join(','));
  const a=await call('/image/upload',body);
  if(a.asset_folder!==folder||!FORMATS.has(a.format)||typeof a.asset_id!=='string')throw Error('Unexpected upload result; review in Cloudinary');
  return {id:a.asset_id,publicId:a.public_id,kind,tier,status:'draft'};
 }
 return Object.freeze({list,upload});
}
