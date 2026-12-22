#!/usr/bin/env node
// Zero-dependency JSON CLI for operating OneLab Autopilot headlessly (ideal for Meta Muse Linux VM & scripts).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openLocalAutopilot } from './autopilot.mjs';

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
        '  doctor                                        Check runtime, SQLite, API keys & Keyword Planner status',
        '  run [--scopes s1,s2] [--planner N] [--limit N] [--no-youtube]',
        '                                                Run daily multi-source product discovery & scoring',
        '  discover-problems --topic "..." [--file signals.json] [--csv trends.csv] [--search]',
        '                                                Mine demand before naming products. --search opts into up to 11 API calls.',
        '  propose-solution --run-id ID --problem ID --keyword "..."',
        '                                                Create a research card for a problem, never auto-approve it',
        '  muse-queue [--run-id ID]                      Show only next actions, blockers and permitted sample checks',
        '  discover-needs --file JSON                    Group US problem records into a new offline run',
        '  review-gap --run-id ID --candidate KEY --revision N --file JSON [--price USD]',
        '                                                Replace market evidence, rerank and check eligibility',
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

  const session = await open({ dataDir: typeof flags['data-dir'] === 'string' ? flags['data-dir'] : null });
  try {
    const ap = session.autopilot;
    let out;
    switch (command) {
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
      case 'discover-problems':
        out = await ap.discoverProblems({
          topic: flags.topic, search: flags.search === true,
          signals: typeof flags.file === 'string' ? JSON.parse(readTextFile(flags.file, 240000)) : [],
          trendCsv: typeof flags.csv === 'string' ? readTextFile(flags.csv, 500000) : ''
        });
        break;
      case 'propose-solution':
        out = ap.proposeSolution({ runId: flags['run-id'], problemId: flags.problem, keyword: flags.keyword });
        break;
      case 'muse-queue': {
        const current = ap.getLatest({ runId: flags['run-id'] });
        out = { ok: !!current.run, runId: current.run?.runId, actions: current.muse };
        break;
      }
      case 'discover-needs':
      case 'review-gap': {
        if (typeof flags.file !== 'string') throw Error('missing_file');
        const payload = JSON.parse(readTextFile(flags.file, 750 * 1024));
        if (command === 'discover-needs') out = ap.discoverNeeds({ records: payload });
        else out = ap.reviewGap({
          runId: flags['run-id'], candidateKey: flags.candidate,
          review: payload, revision: typeof flags.revision === 'string' ? Number(flags.revision) : null,
          priceUsd: typeof flags.price === 'string' ? Number(flags.price) : undefined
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
