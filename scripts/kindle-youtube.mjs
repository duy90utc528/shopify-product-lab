// Optional discovery pass. Reuse the persistent OneLab quota ledger, not a new account.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { openLocalAutopilot } from './autopilot.mjs';
import Paths from '../kindle-paths.js';

const words = s => s.toLowerCase().normalize('NFKD').replaceAll('&',' and ').replace(/['’]/g,'')
  .replace(/[^a-z0-9]+/g,' ').trim();
const queries = [
  'cozy fantasy book recommendations','legends lattes travis baldree book club','the spellshop sarah beth durst review',
  'best spanish graded readers beginners','lingo mastery spanish short stories beginners','olly richards short stories spanish review',
  'best puppy training books trainers','dog training books positive reinforcement','puppy training in seven easy steps zoom room',
  'best productivity books for focus','habit books summary atomic habits','deep work cal newport review',
  'software engineering books recommendations','best coding books self taught programmers','designing data intensive applications book club'
];

export function matchVideo(book,{id,snippet:s}) {
  const key = words(book.title.split(/[:(]|, (?:volume|\d+[a-z]+ edition|the\b)| [–-] /i)[0]);
  const names = words(book.author || '').split(' ').filter(n=>n.length>2 && !['and','the','phd','author'].includes(n));
  const heading = ' ' + words(s.title) + ' ';
  const text = heading + words(s.description || '') + ' ';
  const targets = Paths.destinations(s.description || '').filter(u=>u.startsWith('https://www.amazon.com/dp/')).map(u=>u.slice(-10));
  const titleHit = !!key && text.includes(' ' + key + ' ');
  if (!titleHit && !targets.includes(book.asin)) return null;
  return {source:'https://www.youtube.com/watch?v=' + id,owner:'youtube:' + s.channelId,channel:s.channelTitle,
    heading:s.title.slice(0,220),published:s.publishedAt.slice(0,10),targets,
    titleHit,headingHit:heading.includes(' ' + key + ' '),authorHit:!!names.length && names.every(n=>text.includes(' ' + n + ' '))};
}

async function run(runDir,file) {
  const key=process.env.YOUTUBE_API_KEY;
  if (!key) throw Error('missing_YOUTUBE_API_KEY');
  const raw=readFileSync(file);
  const expected=readFileSync(join(runDir,'cohort.sha256'),'ascii').trim();
  if(createHash('sha256').update(raw).digest('hex')!==expected) throw Error('different_input');
  const books=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,'')).listings;
  const dir=join(runDir,'youtube');
  mkdirSync(dir,{recursive:true});
  const session=await openLocalAutopilot();
  try {
    for(const [i,q] of queries.entries()) {
      const out=join(dir,String(i+1)+'.json');
      if(existsSync(out) && JSON.parse(readFileSync(out,'utf8')).status==='ok') continue;
      if(i) await pause(3400);
      const data=await session.autopilot.findKindleCreators(q);
      const log={provider:'youtube',query:q,checked:new Date().toISOString(),status:'error',hits:[]};
      if(!data.ok) log.error=data.error;
      else {
        const ids=data.leads.map(l=>l.videoId).filter(id=>/^[\w-]{11}$/.test(id));
        const params=new URLSearchParams({part:'snippet',id:ids.join(','),
          fields:'items(id,snippet(channelId,channelTitle,title,publishedAt,description))'});
        const res=ids.length ? await fetch('https://youtube.googleapis.com/youtube/v3/videos?'+params,
          {headers:{'x-goog-api-key':key},signal:AbortSignal.timeout(16000),redirect:'error'}) : null;
        if(res && !res.ok) log.error='http_'+res.status;
        else {
          const videos=res ? (await res.json()).items : [];
          for (const v of videos) for(const b of books) {
            const hit=matchVideo(b,v);
            if(hit) log.hits.push({...hit,asin:b.asin});
          }
          log.status='ok';
          log.returned=videos.length;
        }
      }
      writeFileSync(out,JSON.stringify(log)+'\n',{mode:0o600});
      console.log(i+1,log.status,log.error || log.returned,log.hits.length);
      if(log.status!=='ok') throw Error('youtube_stopped');
    }
  } finally {session.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if(!process.argv[2]) throw Error('provide_run_directory');
  run(process.argv[2],process.argv[3] || 'docs/kindle/pilot100.json').catch(err=>{
    console.error(/^[a-zA-Z_]+$/.test(err.message)?err.message:'youtube_unavailable');
    process.exitCode=1;
  });
}
