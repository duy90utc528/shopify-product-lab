import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runCli} from '../scripts/onelab-cli.mjs';

test('SOP policy, import, evidence, edition and export cases offline',()=>{
  execFileSync(process.platform==='win32'?'python':'python3',['-B','test/kindle_sop_cases.py'],
    {stdio:'pipe',env:{...process.env,PYTHONUTF8:'1'}});
});

test('SOP command imports local records without touching the workspace or publishing demo records',async t=>{
  const root=mkdtempSync(join(tmpdir(),'onelab-sop-'));
  const dest=join(root,'local review');
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const offline={open:()=>assert.fail('SOP should not open the product database')};
  writeFileSync(join(root,'04_Kenh.csv'),[
    'id,kenh,nhom_sach_goi_y,url_bang_chung,url_hanh_dong,dieu_kien',
    'E1,Book Club,all,https://club.example.org/rules,https://club.example.org/apply,Check terms'].join('\n'));
  const csv=['book_id,title,author,market,format,category,price,currency,verified_product_url,asin_isbn,rights,ai_text_art_translation,kdp_select_start_end,buyer,reader,occasion,problem',
    'TEST,Testing,Author,Amazon.com US,Kindle,child,1.99,USD,,,,,,Parents,Children,First trip,'];
  const source=join(root,'05_Danh_muc_sach.csv');
  writeFileSync(source,csv.join('\n'));
  const args=['kindle-sop','--bundle',root,'--run',dest,'--end','2025-10-31'];
  const first=await runCli(args,offline);
  assert.equal(first.exitCode,0);
  assert.equal(first.json.freeEditorial,0);
  assert.equal(first.json.queries,0);
  assert.equal(first.json.editions,1);
  const ideas=await runCli(['kindle','--file',join(dest,'onelab-ideas.json')],offline);
  assert.equal(ideas.json.ok,true);
  assert.equal(ideas.json.books.length,1);
  assert.equal(JSON.parse(readFileSync(join(dest,'search-plan.json'))).length,10);
  const changed=await runCli([...args.slice(0,-1),'2025-11-01'],offline);
  assert.equal(changed.exitCode,1);
  writeFileSync(source,csv.concat(csv[1]).join('\n'));
  assert.equal((await runCli(args,offline)).json.error,'duplicate_or_missing_edition');
});
