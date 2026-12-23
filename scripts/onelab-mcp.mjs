#!/usr/bin/env node
// Zero-dependency MCP (Model Context Protocol) stdio server for OneLab Autopilot.
// Designed for Meta Muse (Linux VM) and any standard MCP stdio client.
// stdout is reserved strictly for JSON-RPC 2.0 messages; diagnostics go to stderr.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openLocalAutopilot } from './autopilot.mjs';

const SERVER_INFO = { name: 'onelab-autopilot', version: '1.0.0' };

const str = { type: 'string' };
const num = { type: 'number', minimum: 0 };
const ref = { url: str, date: str };
const records = (properties, required, maxItems = 20) => ({
  type: 'array', maxItems, items: { type: 'object', properties, required, additionalProperties: false }
});
const offer = { ...ref, zip: str, days: { type: 'integer', minimum: 1 } };
const reviewSchema = {
  type: 'object', additionalProperties: false, properties: {
    segment: str, problem: str, reviewedOn: str, reason: str, proofUrl: str, organicPlan: str, organicUrl: str,
    riskNote: str, sku: str, variableUsd: num,
    edge: { type: 'string', enum: ['verified', 'none'] },
    risk: { type: 'string', enum: ['clear', 'blocked'] }, supply: { type: 'string', enum: ['ready', 'blocked'] },
    complaints: records({ ...ref, note: str }, ['url', 'date', 'note']),
    comparisons: records({ ...offer, note: str, priceUsd: num,
      site: { type: 'string', enum: ['amazon', 'walmart', 'temu', 'tiktok'] },
      match: { type: 'string', enum: ['same', 'different', 'absent'] }
    }, ['site', 'match', 'date', 'note', 'url']),
    quotes: records({ ...offer, landedUsd: num }, ['zip', 'url', 'date', 'days', 'landedUsd'])
  }
};
export const MCP_TOOLS = [
  {
    name: 'discover_market_problems',
    description: 'Start from a US audience or activity, no product keyword. Supply raw public reports, reviews, launches or offers with the source URL. Set usVerified only after confirming a dated US observation. Optional search=true uses up to 11 external Brave queries and requires owner approval for API usage.',
    annotations: { title: 'Discover market problems', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: { type: 'object', additionalProperties: false, required: ['topic'], properties: {
      topic: str, search: { type: 'boolean', default: false }, trendCsv: str,
      signals: records({ ...ref, title: str, text: str, kind: { type: 'string', enum: ['review', 'launch', 'discussion', 'offer'] },
        usVerified: { type: 'boolean' } }, ['url'], 250)
    } }
  },
  {
    name: 'propose_market_solution',
    description: 'Create a pending hypothesis for a specific problemId from a study run. English search keyword only. Competitor listings never count as validated evidence.',
    annotations: { title: 'Propose a solution', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, required: ['runId', 'problemId', 'keyword'],
      properties: { runId: str, problemId: str, keyword: str } }
  },
  {
    name: 'discover_needs',
    description: 'Start an offline research run from dated US problems. Repeat the same English keyword, problem and segment for independent reports. HTTPS sources without query strings. No remote requests.',
    annotations: { title: 'Import US needs', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, required: ['records'], properties: {
      records: records({ ...ref, keyword: str, problem: str, segment: str, note: str },
        ['url', 'date', 'note', 'keyword', 'problem', 'segment'], 200)
    } }
  },
  {
    name: 'review_market_gap',
    description: 'Replace signals.review from get_today_products using reviewRevision. Keep all evidence. Use YYYY-MM-DD and clean HTTPS sources. Compare identical ZIP, all-in prices and shipping days. Report missing evidence as pending. Never invent records.',
    annotations: { title: 'Review market gap', readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, required: ['runId', 'candidateKey', 'revision', 'review'],
      properties: { runId: str, candidateKey: str, revision: { type: 'integer', minimum: 0 }, priceUsd: num, review: reviewSchema } }
  },
  {
    name: 'check_health',
    description: 'Check OneLab runtime health: Node version, SQLite path, YOUTUBE_API_KEY, Google Keyword Planner session status, and stored counts.',
    annotations: { title: 'Check OneLab Health', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'run_daily_autopilot',
    description: 'Run OneLab daily multi-source US product discovery (Stack Exchange pains, YouTube Shorts US, Google Taxonomy, Trending RSS, and Keyword Planner US if connected), compute transparent 0-100 priority scores + evaluation + marketing insights, and persist to SQLite.',
    annotations: { title: 'Run Daily Product Autopilot', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        scopes: {
          type: 'array',
          items: { type: 'string', enum: ['home_storage', 'pet_accessories', 'craft_kits'] },
          description: 'Product scopes to scan (defaults to all 3).'
        },
        maxPlannerLookups: {
          type: 'integer',
          minimum: 0,
          maximum: 8,
          description: 'Max Keyword Planner US lookups (each spaced 10.5s; 0 skips live Planner calls).'
        },
        refreshYoutube: {
          type: 'boolean',
          description: 'Whether to fetch fresh 30-day YouTube Shorts US videos for stale sectors (default true).'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 15,
          description: 'Number of ranked product cards to return (default 10).'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'get_today_products',
    description: 'Read ranked product cards from the latest (or specified runId/day) autopilot run, including run.sources.discovery, muse tasks, aggregate linked organic results, marketGap.status, checks, signals.review, reviewRevision, research signals, confidence, risks, marketing insights, Trends URLs, and saved Muse insights.',
    annotations: { title: 'Get Today Ranked Products', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        runId: { type: 'string', description: 'Optional specific run ID (e.g. ap_...).' },
        day: { type: 'string', description: 'Optional UTC day filter YYYY-MM-DD.' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'lookup_keyword_planner',
    description: 'Query Google Keyword Planner US for one English product keyword (respecting 10s interval and daily quota). If candidateKey is supplied, attaches volume directly to that product card and recalculates its 0-100 score.',
    annotations: { title: 'Lookup US Keyword Planner', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      required: ['keyword'],
      properties: {
        keyword: { type: 'string', description: 'English US product keyword (e.g. "reusable pet hair roller").' },
        runId: { type: 'string', description: 'Optional autopilot run ID (defaults to latest).' },
        candidateKey: { type: 'string', description: 'Optional candidateKey to update with the Planner result.' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'analyze_trends_csv',
    description: 'Attach a Google Trends 12-month weekly CSV and/or Related Queries (Rising) text or file path, plus optional US retail test price, to a product card and recalculate its 4-week momentum and 0-100 score.',
    annotations: { title: 'Attach Google Trends CSV & Re-score', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      required: ['candidateKey'],
      properties: {
        candidateKey: { type: 'string', description: 'Candidate key from get_today_products.' },
        runId: { type: 'string', description: 'Optional autopilot run ID (defaults to latest).' },
        csvText: { type: 'string', description: 'Raw text of Google Trends weekly CSV (multiTimeline.csv).' },
        csvPath: { type: 'string', description: 'Local path to Google Trends weekly CSV file.' },
        risingText: { type: 'string', description: 'Raw text of relatedQueries.csv or pasted "query, +250%" lines.' },
        risingPath: { type: 'string', description: 'Local path to relatedQueries.csv file.' },
        property: { type: 'string', enum: ['shopping', 'web', 'youtube'], description: 'Trends surface (default shopping).' },
        priceUsd: { type: 'number', description: 'Optional planned US retail test price in USD.' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'generate_organic_brief',
    description: 'Generate a complete Shopify SEO + multi-channel organic marketing brief (Shopify SEO title/meta/FAQ/CSV, blog outline, 4 clips x 3 channels Facebook Reels / TikTok / YouTube Shorts with UTM CSV, and Markdown) only for a marketGap eligible candidate.',
    annotations: { title: 'Generate Multi-Channel Organic Brief', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      required: ['candidateKey'],
      properties: {
        candidateKey: { type: 'string', description: 'Candidate key from get_today_products.' },
        runId: { type: 'string', description: 'Optional autopilot run ID (defaults to latest).' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'save_agent_insight',
    description: 'Write Muse Spark / AI agent deep marketing insights, buyer psychology angles, ready-to-shoot hooks, short-form scripts, objections, and next actions back onto a product card in OneLab SQLite so they render in the UI.',
    annotations: { title: 'Save Muse Marketing Insight', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      required: ['candidateKey', 'insight'],
      properties: {
        candidateKey: { type: 'string', description: 'Candidate key from get_today_products.' },
        runId: { type: 'string', description: 'Optional autopilot run ID (defaults to latest).' },
        insight: {
          type: 'object',
          properties: {
            agentName: { type: 'string', description: 'Agent display name (default "Muse Spark").' },
            executiveTake: { type: 'string', description: 'Concise strategic verdict & angle.' },
            painAngle: { type: 'string', description: 'Deep customer pain & emotional trigger insight.' },
            hooks: { type: 'array', items: { type: 'string' }, description: 'Up to 6 ready-to-shoot 3-second hooks.' },
            objections: { type: 'array', items: { type: 'string' }, description: 'Up to 6 buyer objections & answers.' },
            nextActions: { type: 'array', items: { type: 'string' }, description: 'Up to 6 concrete next steps.' },
            scripts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  channel: { type: 'string' },
                  title: { type: 'string' },
                  hook: { type: 'string' },
                  body: { type: 'string' },
                  cta: { type: 'string' }
                }
              }
            }
          }
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'list_opportunities',
    description: 'List active Opportunity dossiers stored in OneLab SQLite.',
    annotations: { title: 'List Opportunities', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'create_opportunity',
    description: 'Promote a marketGap eligible autopilot product candidate into an Opportunity dossier in OneLab SQLite.',
    annotations: { title: 'Promote Candidate to Opportunity', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      required: ['candidateKey'],
      properties: {
        candidateKey: { type: 'string', description: 'Candidate key from get_today_products.' },
        runId: { type: 'string', description: 'Optional autopilot run ID (defaults to latest).' },
        title: { type: 'string', description: 'Optional custom dossier title.' },
        priceUsd: { type: 'number', description: 'Optional planned retail price in USD.' }
      },
      additionalProperties: false
    }
  }
];

function readOptionalFile(pathStr, limitBytes) {
  if (!pathStr || typeof pathStr !== 'string') return '';
  const data = readFileSync(resolve(pathStr));
  if (data.byteLength > limitBytes) throw Error('file_too_large');
  return data.toString('utf8');
}

export function createMcpDispatcher(autopilot) {
  async function invokeTool(name, args = {}) {
    switch (name) {
      case 'discover_market_problems':
        return await autopilot.discoverProblems(args);
      case 'propose_market_solution':
        return autopilot.proposeSolution(args);
      case 'discover_needs':
        return autopilot.discoverNeeds({ records: args.records });
      case 'review_market_gap':
        return autopilot.reviewGap(args);
      case 'check_health':
        return await autopilot.health();
      case 'run_daily_autopilot':
        return await autopilot.runDaily({
          trigger: 'mcp',
          scopes: args.scopes,
          maxPlannerLookups: args.maxPlannerLookups,
          refreshYoutube: args.refreshYoutube,
          limit: args.limit
        });
      case 'get_today_products':
        return { ok: true, ...autopilot.getLatest({ runId: args.runId || null, day: args.day || null }) };
      case 'lookup_keyword_planner':
        return await autopilot.lookupPlanner({
          keyword: args.keyword,
          runId: args.runId || null,
          candidateKey: args.candidateKey || null
        });
      case 'analyze_trends_csv': {
        const csvText = args.csvText || (args.csvPath ? readOptionalFile(args.csvPath, 500000) : '');
        const risingText = args.risingText || (args.risingPath ? readOptionalFile(args.risingPath, 200000) : '');
        return autopilot.attachTrends({
          runId: args.runId || null,
          candidateKey: args.candidateKey,
          csvText,
          risingText,
          property: args.property || 'shopping',
          priceUsd: args.priceUsd
        });
      }
      case 'generate_organic_brief':
        return autopilot.generateBrief({
          runId: args.runId || null,
          candidateKey: args.candidateKey
        });
      case 'save_agent_insight':
        return autopilot.saveAgentInsight({
          runId: args.runId || null,
          candidateKey: args.candidateKey,
          insight: args.insight
        });
      case 'list_opportunities':
        return await autopilot.listOpportunities();
      case 'create_opportunity':
        return await autopilot.createOpportunity({
          runId: args.runId || null,
          candidateKey: args.candidateKey,
          title: args.title || null,
          priceUsd: args.priceUsd ?? null
        });
      default:
        return { ok: false, error: 'unknown_tool', tool: name };
    }
  }

  return async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') {
      return { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const { id, method, params } = msg;
    const isNotification = id === undefined;

    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return null;
    }
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2025-03-26',
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO
        }
      };
    }
    if (method === 'ping') {
      return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
    }
    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
    }
    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      try {
        const output = await invokeTool(toolName, toolArgs);
        const isError = output?.ok === false;
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
            isError
          }
        };
      } catch (err) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify({ ok: false, error: String(err?.message || 'tool_error') }) }],
            isError: true
          }
        };
      }
    }
    if (isNotification) return null;
    return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } };
  };
}

async function runStdioServer() {
  const session = await openLocalAutopilot();
  const dispatch = createMcpDispatcher(session.autopilot);
  let framing = 'ndjson'; // Auto-detect Content-Length framing if a client sends it.
  let buffer = Buffer.alloc(0);

  function send(response) {
    if (!response) return;
    const payload = JSON.stringify(response);
    if (framing === 'content-length') {
      const len = Buffer.byteLength(payload, 'utf8');
      process.stdout.write(`Content-Length: ${len}\r\n\r\n${payload}`);
    } else {
      process.stdout.write(payload + '\n');
    }
  }

  async function processMessageText(rawText) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    let msg;
    try { msg = JSON.parse(trimmed); }
    catch {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      return;
    }
    const reply = await dispatch(msg);
    send(reply);
  }

  let chain = Promise.resolve();
  process.stdin.on('data', chunk => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length > 0) {
      const head = buffer.subarray(0, Math.min(32, buffer.length)).toString('utf8');
      if (/^Content-Length:/i.test(head)) {
        framing = 'content-length';
        const sep = buffer.indexOf('\r\n\r\n');
        if (sep < 0) break;
        const headerText = buffer.subarray(0, sep).toString('utf8');
        const m = /Content-Length:\s*(\d+)/i.exec(headerText);
        if (!m) { buffer = buffer.subarray(sep + 4); continue; }
        const len = Number(m[1]);
        const bodyStart = sep + 4;
        if (buffer.length < bodyStart + len) break;
        const body = buffer.subarray(bodyStart, bodyStart + len).toString('utf8');
        buffer = buffer.subarray(bodyStart + len);
        chain = chain.then(() => processMessageText(body));
      } else {
        const nl = buffer.indexOf(0x0a);
        if (nl < 0) break;
        const line = buffer.subarray(0, nl).toString('utf8');
        buffer = buffer.subarray(nl + 1);
        if (line.trim()) chain = chain.then(() => processMessageText(line));
      }
    }
  });

  const shutdown = () => {
    chain.finally(() => {
      try { session.close(); } catch { /* already closed */ }
      process.exit(0);
    });
  };
  process.stdin.on('end', shutdown);
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  runStdioServer().catch(err => {
    process.stderr.write('OneLab MCP server failed: ' + String(err?.message || err) + '\n');
    process.exit(1);
  });
}
