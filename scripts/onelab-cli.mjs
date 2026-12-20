#!/usr/bin/env node
// Zero-dependency JSON CLI for operating OneLab Autopilot headlessly (ideal for Meta Muse Linux VM & scripts).
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLocalAutopilot } from './autopilot.mjs';
import Kindle from '../kindle-core.js';
import Market from '../kindle-market.js';
import pilot from '../kindle-pilot.js';
import { marketCommand, findCreators } from './kindle-market.mjs';
import { studioCommand } from './app-studio.mjs';
import { appCommand } from './app-study.mjs';

function parseFlags(args) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith('--')) flags[key] = true;
      else { flags[key] = next; i++; }
    } else {
      positional.push(token);
    }
  }
  return { flags, positional };
}

function readTextFile(pathStr, limitBytes) {
  const buf = readFileSync(resolve(pathStr));
  if (buf.byteLength > limitBytes) throw Error('file_too_large');
  return buf.toString('utf8');
}

export async function runCli(argv = process.argv.slice(2), { open = openLocalAutopilot } = {}) {
  const [command = 'help', ...rest] = argv;
  const { flags } = parseFlags(rest);

  if (command === 'help' || command === '--help' || command === '-h') {
    return {
      exitCode: 0,
      text: [
        'OneLab Autopilot CLI (zero-dependency Node >= 22.13)',
        '',
        'Commands:',
        '  app-studio --doctor | --repos',
        '  app-studio (--demo | --file JSON | --session JSON) [--study ID] [--agent codex|antigravity]',
        '             [--feedback demo|LEDGER.json|reviews.csv] [--app STORE_ID] [--features features.csv] [--focus THEME]',
        '             [--sync JSON | --result RESULT.json --decision accept|revise|back [--qa QA.json]]',
        '             [--out NEW_DIRECTORY | --html NEW.html]   Create a private session and a handoff for one task',
        '  app-study (--demo | --file RESEARCH.json | --run DIRECTORY) [--days 7|30|90]',
        '            [--format summary|brief|json|html|survey|followup|orders] [--orders CSV --sku SKU] [--response RESPONSE.json] [--out NEW_FILE]',
        '            [--study ID --route ID]            Export a standalone survey for an eligible channel',
        '  kindle (--examples | --file JSON | --topic "...") [--pick N] [--format markdown]',
        '                                                Compare ideas or plan one book offline. Pick a 1-based rank.',
        '  kindle-market --extract FILE.txt             Draft fields from one public US Kindle excerpt offline',
        '  kindle-sop --bundle SOP.zip --run DIRECTORY [--catalog BOOKS.csv | --demo] [--end YYYY-MM-DD]',
        '             [--field onelab-field.json] [--collect]  Review demand and channels with Python 3.10+',
        '  kindle-market [--examples | --file JSON/CSV] [--merge JSON/CSV] [--out NEW.json]',
        '                [--format summary|paths|json|markdown|data|trial] [--focus ASIN]',
        '                [--inspect HTTPS_URL --focus ASIN --method review [--html SAVED_FILE --checked YYYY-MM-DD]]',
        '                [--asin ASIN --days 3 | --node ID --list best|new|free --limit 30 --date YYYY-MM-DD]',
        '                                                --asin/--node use one KDPTop API call. Optional --niche NAME.',
        '  kindle-creators --keyword "..." [--asin ASIN] YouTube US search, plus one description lookup with ASIN',
        '  doctor                                        Check runtime, SQLite, API keys & Keyword Planner status',
        '  run [--scopes s1,s2] [--planner N] [--limit N] [--no-youtube]',
        '                                                Run daily multi-source product discovery & scoring',
        '  today [--day YYYY-MM-DD] [--run-id ID]        Print ranked product cards & marketing insights',
        '  planner --keyword "..." [--candidate KEY]     Query US Keyword Planner (optional attach to candidate)',
        '  attach-trends --candidate KEY [--csv FILE] [--rising FILE] [--property shopping|web|youtube] [--price USD]',
        '                                                Attach Google Trends CSV / price & recalculate score',
        '  brief --candidate KEY [--format json|markdown|shopify-csv|utm-csv]',
        '                                                Generate SEO + 3-channel Organic Brief',
        '  save-insight --candidate KEY (--file JSON | --json JSON)',
        '                                                Save Muse Spark marketing insight back onto card',
        '  opportunities                                 List active Opportunity dossiers',
        '  promote --candidate KEY [--title "..."] [--price USD]',
        '                                                Create an Opportunity dossier from a product card'
      ].join('\n')
    };
  }

  if (command === 'app-studio') return studioCommand(flags);
  if (command === 'app-study') return appCommand(flags);
  if (command === 'kindle-sop') {
    const script=fileURLToPath(new URL('./kindle_sop.py',import.meta.url));
    const result=spawnSync(process.platform==='win32'?'python':'python3',[script,...rest],
      {encoding:'utf8',windowsHide:true,env:{...process.env,PYTHONUTF8:'1'}});
    if(result.error || result.status) return {exitCode:1,json:{ok:false,error:
      result.error?.code==='ENOENT'?'python3_required':result.stderr?.match(/kindle-sop: (\w+)/)?.[1]||'invalid_sop_or_options'}};
    return {exitCode:0,json:{ok:true,...JSON.parse(result.stdout)}};
  }
  // Pure planning does not need the SQLite workspace or any credentials.
  if (command === 'kindle-market') {
    try {
      if (flags.extract) return { exitCode:0, json:{ok:true, draft:Market.draftListing(readTextFile(flags.extract,200000))} };
      return await marketCommand(flags);
    }
    catch (err) { return { exitCode:1,json:{ ok:false,error:err instanceof SyntaxError ? 'invalid_json' : err.message } }; }
  }
  if (command === 'kindle') {
    try {
      if ([flags.examples, flags.file, flags.topic].filter(Boolean).length !== 1) throw Error('choose_examples_file_or_topic');
      const input = flags.examples ? pilot : flags.file ? JSON.parse(readTextFile(flags.file, 2000000)) : { topic: flags.topic };
      let book = input;
      if (input?.books) {
        const result = Kindle.compare({ books: input.books });
        if (!flags.pick) return { exitCode: 0, json: { ...result, books: input.books } };
        const rank = Number(flags.pick);
        if (!Number.isInteger(rank) || rank < 1 || rank > result.ranking.length || flags.pick === true) throw Error('invalid_rank');
        book = input.books[result.ranking[rank - 1].index];
      }
      const json = Kindle.plan(book);
      return flags.format === 'markdown' ? { exitCode: 0, text: json.instruction } : { exitCode: 0, json };
    } catch (err) {
      return { exitCode: 1, json: { ok: false, error: err instanceof SyntaxError ? 'invalid_json' : err.message } };
    }
  }
  const session = await open({ dataDir: typeof flags['data-dir'] === 'string' ? flags['data-dir'] : null });
  try {
    const ap = session.autopilot;
    let out;
    switch (command) {
      case 'kindle-creators':
        out = await findCreators(ap,flags.keyword,flags.asin);
        break;
      case 'doctor':
        out = await ap.health();
        break;
      case 'run': {
        const scopes = typeof flags.scopes === 'string'
          ? flags.scopes.split(',').map(s => s.trim()).filter(Boolean)
          : undefined;
        const maxPlannerLookups = flags.planner !== undefined ? Number(flags.planner) : 5;
        const limit = flags.limit !== undefined ? Number(flags.limit) : 10;
        const refreshYoutube = flags['no-youtube'] ? false : true;
        out = await ap.runDaily({
          trigger: 'cli',
          scopes,
          maxPlannerLookups: Number.isInteger(maxPlannerLookups) ? maxPlannerLookups : 5,
          refreshYoutube,
          limit: Number.isInteger(limit) ? limit : 10,
          onProgress: p => {
            if (flags.verbose) process.stderr.write(`[${p.stage}] ${p.message}\n`);
          }
        });
        break;
      }
      case 'today':
        out = { ok: true, ...ap.getLatest({ runId: flags['run-id'] || null, day: flags.day || null }) };
        break;
      case 'planner':
        out = await ap.lookupPlanner({
          keyword: flags.keyword,
          runId: flags['run-id'] || null,
          candidateKey: flags.candidate || null
        });
        break;
      case 'attach-trends': {
        const csvText = typeof flags.csv === 'string' ? readTextFile(flags.csv, 500000) : '';
        const risingText = typeof flags.rising === 'string' ? readTextFile(flags.rising, 200000) : '';
        out = ap.attachTrends({
          runId: flags['run-id'] || null,
          candidateKey: flags.candidate,
          csvText,
          risingText,
          property: typeof flags.property === 'string' ? flags.property : 'shopping',
          priceUsd: flags.price !== undefined ? Number(flags.price) : undefined
        });
        break;
      }
      case 'brief': {
        const res = ap.generateBrief({ runId: flags['run-id'] || null, candidateKey: flags.candidate });
        if (!res.ok) { out = res; break; }
        const fmt = flags.format || 'json';
        if (fmt === 'markdown') return { exitCode: 0, text: res.markdown };
        if (fmt === 'shopify-csv') return { exitCode: 0, text: res.shopifyCsv };
        if (fmt === 'utm-csv') return { exitCode: 0, text: res.utmCsv };
        out = res;
        break;
      }
      case 'save-insight': {
        const rawText = typeof flags.file === 'string'
          ? readTextFile(flags.file, 100000)
          : (typeof flags.json === 'string' ? flags.json : '');
        if (!rawText) { out = { ok: false, error: 'missing_insight_payload' }; break; }
        out = ap.saveAgentInsight({
          runId: flags['run-id'] || null,
          candidateKey: flags.candidate,
          insight: JSON.parse(rawText)
        });
        break;
      }
      case 'opportunities':
        out = await ap.listOpportunities();
        break;
      case 'promote':
        out = await ap.createOpportunity({
          runId: flags['run-id'] || null,
          candidateKey: flags.candidate,
          title: typeof flags.title === 'string' ? flags.title : null,
          priceUsd: flags.price !== undefined ? Number(flags.price) : null
        });
        break;
      default:
        out = { ok: false, error: 'unknown_command', command };
    }
    return { exitCode: out?.ok === false ? 1 : 0, json: out };
  } catch (err) {
    return { exitCode: 1, json: { ok: false, error: String(err?.message || 'cli_error') } };
  } finally {
    session.close();
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  runCli().then(result => {
    if (result.text !== undefined) process.stdout.write(result.text + '\n');
    else process.stdout.write(JSON.stringify(result.json, null, 2) + '\n');
    process.exitCode = result.exitCode;
  }).catch(err => {
    process.stderr.write(String(err?.message || err) + '\n');
    process.exitCode = 1;
  });
}
