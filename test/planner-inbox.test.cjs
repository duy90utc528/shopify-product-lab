const test=require('node:test'),assert=require('node:assert/strict');
const Inbox=require('../planner-inbox.js'), Planner=require('../keyword-lab.js');
test('batch input deduplicates and rejects private-like input; no case-folded duplicate output',()=>{
 assert.deepEqual(Inbox.terms('Small Closet Shelf\nsmall closet  shelf\nfoo@bar.com\n123456789\nsmall bathroom towel rack'),['small closet shelf','small bathroom towel rack']);
 assert.equal(Inbox.terms(Array.from({length:70},(_,i)=>'rack '+i).join('\n')).length,60);
});
test('one batch preserves exact reported values, ranges, missing, explicit zero and unmatched',()=>{
 const input='Keyword,Avg. monthly searches\nsmall closet shelf,123\nsmall bathroom towel rack,100–1K\ncable pouch,0\ncloset organizer,—';
 const report=Planner.imported(input,'planner_csv',false,'google');
 assert.equal(report.market,'unknown');
 const out=Inbox.matchRows(report,['small closet shelf','small bathroom towel rack','cable pouch','closet organizer','closet shelf']);
 assert.deepEqual(out.map(x=>x.status),['value','range','zero','missing','unmatched']);
 assert.deepEqual(out[1].range,{lower:100,upper:1000});
 assert.equal(Inbox.scope(false,'2025-12-01','2026-11-30','2026-12-14'),'unknown');
 assert.equal(Inbox.scope(true,'2025-12-01','2027-01-01','2026-12-14'),'unknown');
 assert.equal(Inbox.scope(true,'2025-12-01','2026-11-30','2026-12-14'),'confirmed_by_user');
});
test('Vietnamese Planner export supports known headings, grouped numbers and ranges without guessing ambiguous formats',()=>{
 const report=Planner.imported('Từ khóa\tSố lượt tìm kiếm trung bình hằng tháng\ncloset shelf\t1.000\ncable pouch\t1.000–10.000\ntowel rack\t1,4','planner_csv',false,'google');
 assert.equal(report.rows[0].volume,1000);
 assert.deepEqual(report.rows[1].volumeRange,{lower:1000,upper:10000});
 assert.equal(report.rows[2].volume,null);
});
test('folder scan reads only candidate report metadata, not unrelated files, incomplete downloads or subfolders',async()=>{
 const read=[];
 const file=(name,kind='file')=>({name,kind,async getFile(){read.push(name);return {size:42,lastModified:678};}});
 const handle={async *values(){yield file('Keyword Stats 2026-12-14.csv');yield file('salary.csv');yield file('Keyword Stats.csv.crdownload');yield file('Keyword Stats.csv','directory');}};
 const found=await Inbox.folderEntries(handle);
 assert.deepEqual(read,['Keyword Stats 2026-12-14.csv']);
 assert.equal(found.get(read[0]).signature,'42:678');
 const tooMany={async *values(){for(let i=0;i<61;i++)yield file('unrelated-'+i);}};
 await assert.rejects(()=>Inbox.folderEntries(tooMany),/quá nhiều/);
});
