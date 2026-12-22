import {existsSync,readFileSync,writeFileSync,mkdirSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {collectFree,dayOf,forums} from './sources.mjs';
import {discover,extend} from './discover.mjs';
import {markdown} from './report.mjs';

export async function build(dir,{now=Date.now(),get,sleep}={}) {
  mkdirSync(dir,{recursive:true,mode:0o700});
  const file = join(dir,'history.json');
  const previous = existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) : undefined;
  if (previous && (previous.version!==1 || !previous.days || !Array.isArray(previous.stats) ||
      !/^\d{4}-\d\d-\d\d$/.test(previous.day) || previous.day>dayOf(now))) throw Error('invalid_history');
  if (previous?.day===dayOf(now)) return {cached:true,day:previous.day,requests:0};
  const s = await collectFree({previous,now,get,sleep});
  const usable = forums.filter(site=>s.sources[site].since && s.sources[site].since<s.day);
  if (!usable.length) {
    console.error('No available community data',JSON.stringify(s.sources));
    throw Error('no_discussion_coverage');
  }
  const history = extend(previous,s);
  const report = discover(history,s);
  const output = markdown(report);
  writeFileSync(file,JSON.stringify(history)+'\n');
  writeFileSync(join(dir,'latest.json'),JSON.stringify(report,null,2)+'\n');
  writeFileSync(join(dir,'README.md'),output);
  return {cached:false,report,output};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const dir=process.argv[2];
  if (!dir) throw Error('choose_an_output_directory');
  const result=await build(dir);
  if (result.cached) console.log('OneLab already published for '+result.day);
  else {
    const r=result.report;
    console.log('OneLab '+JSON.stringify({day:r.day,requests:r.requests,questions:r.questions,recent:r.recent,markets:r.markets,
      campaigns:r.campaigns.length,sources:r.sources}));
    for (const l of r.leads) console.log('OneLab '+JSON.stringify([l.site,l.tag,l.need,l.related,l.windows[90]]));
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,result.output);
    else console.log(result.output);
  }
}
