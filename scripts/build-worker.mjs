// Zero-dependency deterministic bundle for the Sites Worker. The file list,
// not the checkout contents, is the boundary of what a browser may download.
import { readFileSync, readdirSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const mime = {
  'index.html': 'text/html',
  'app-feedback.js':'text/javascript','app-feedback-pilot.js':'text/javascript','app-spec.js':'text/javascript',
  'app-studio.html':'text/html', 'app-studio.css':'text/css', 'app-studio.js':'text/javascript',
  'app-studio-zip.js':'text/javascript', 'app-studio-page.js':'text/javascript', 'app-studio-sources.js':'text/javascript',
  'app-intelligence.html':'text/html', 'app-intelligence.css':'text/css', 'app-intelligence.js':'text/javascript',
  'app-survey.js':'text/javascript', 'app-intelligence-page.js':'text/javascript', 'app-pilot.js':'text/javascript',
  'kindle.html': 'text/html', 'kindle.css': 'text/css', 'kindle-core.js': 'text/javascript',
  'kindle-pilot.js': 'text/javascript', 'kindle-page.js': 'text/javascript',
  'kindle-market.html': 'text/html', 'kindle-market.css': 'text/css', 'kindle-market.js': 'text/javascript',
  'kindle-market-sample.js': 'text/javascript', 'kindle-market-page.js': 'text/javascript',
  'kindle-paths.js': 'text/javascript',
  'kindle-sop.html': 'text/html', 'kindle-sop-page.js': 'text/javascript',
  'app.js': 'text/javascript',
  'core.js': 'text/javascript',
  'workspace-instance.js': 'text/javascript',
  'styles.css': 'text/css',
  'pilot-us-2026-12.json': 'application/json',
  'research-trends.html': 'text/html',
  'research-trends.js': 'text/javascript',
  'keyword-lab.html': 'text/html',
  'keyword-lab.js': 'text/javascript',
  'planner-response.js': 'text/javascript',
  'keyword-lab.css': 'text/css',
  'marketing-lab.html': 'text/html',
  'marketing-lab.js': 'text/javascript',
  'marketing-lab.css': 'text/css',
  'discovery.html': 'text/html',
  'discovery.js': 'text/javascript',
  'discovery-pilot.js': 'text/javascript',
  'discovery-session.js': 'text/javascript',
  'discovery.css': 'text/css',
  'discovery-engine.js': 'text/javascript',
  'discovery-sample.json': 'application/json',
  'radar.js': 'text/javascript',
  'catalog-radar.js': 'text/javascript',
  'community-radar.js': 'text/javascript',
  'tiktok-shop-watch.js': 'text/javascript',
  'product-radar.js': 'text/javascript',
  'demand-crosscheck.js': 'text/javascript',
  'planner-inbox.js': 'text/javascript',
  'opportunity.html': 'text/html', 'opportunity.css': 'text/css',
  'opportunity-core.js': 'text/javascript', 'opportunity.js': 'text/javascript', 'supplier-request.js': 'text/javascript',
  'organic-brief.html': 'text/html', 'organic-brief.css': 'text/css', 'organic-brief.js': 'text/javascript', 'organic-brief-page.js': 'text/javascript',
  'autopilot-core.js': 'text/javascript', 'autopilot-ui.js': 'text/javascript'
};
function read(file) {
  const path = join(root, file);
  if (!lstatSync(path).isFile()) throw Error('Expected a regular file: ' + file);
  const text = readFileSync(path, 'utf8');
  if (!text.trim()) throw Error('Empty file: ' + file);
  return text;
}
function checkSource(source, mode) {
  const result = spawnSync(process.execPath, ['--check', '--input-type=' + mode], { input: source });
  if (result.status !== 0) {
    // Never include emitted source lines (which can contain the full asset map).
    const line = result.stderr?.toString().match(/\[stdin\]:(\d+)/)?.[1];
    throw Error('Cannot verify JavaScript' + (line ? ' at line ' + line : ''));
  }
}
export function compileWorker() {
  const assets = {};
  for (const [file, type] of Object.entries(mime)) {
    const source = read(file);
    if (type === 'application/json') JSON.parse(source);
    if (type === 'text/javascript') checkSource(source, 'commonjs');
    assets['/' + file] = [type, source];
  }
  const plannerResponse = 'const PlannerResponse = (() => { const module = { exports: {} };\n'+assets['/planner-response.js'][1]+'\nreturn module.exports; })();';
  const plannerWeb = read('server/planner-web.mjs')
    .replace("import PlannerResponse from '../planner-response.js';", '')
    .replace(/^export function createPlannerWeb/m, 'function createPlannerWeb');
  const research = read('server/research.mjs')
    .replace("import { createPlannerWeb } from './planner-web.mjs';", '')
    .replace(/^export function createResearch/m, 'function createResearch');
  const opportunityLogic = read('server/opportunity.mjs').replace(/^export function createOpportunity/m, 'function createOpportunity');
  const opportunityCore = 'const Opportunity = (() => { const module = { exports: {} };\n'+assets['/opportunity-core.js'][1]+'\nreturn module.exports; })();';
  const discoverySession = 'const DiscoverySession = ((Core) => { const module = { exports: {} }; const require = () => Core;\n'+
    assets['/discovery-session.js'][1]+'\nreturn module.exports; })(Opportunity);';
  const discoveryEngine = 'const DiscoveryEngine = ((Session) => { const module = { exports: {} }; const require = () => Session;\n'+
    assets['/discovery-engine.js'][1]+'\nreturn module.exports; })(DiscoverySession);';
  const server = [plannerResponse,plannerWeb,research,opportunityLogic,opportunityCore,discoverySession,discoveryEngine].join('\n')+'\n'+read('server/worker.mjs')
    .replace("import { createResearch } from './research.mjs';", '')
    .replace("import { createOpportunity } from './opportunity.mjs';", '')
    .replace("import Opportunity from '../opportunity-core.js';", '')
    .replace("import DiscoverySession from '../discovery-session.js';", '')
    .replace("import DiscoveryEngine from '../discovery-engine.js';", '')
    .replace(/^export function createWorker/m, 'function createWorker');
  const core = assets['/core.js'][1];
  const js = server + '\nconst Lab = (() => { const module = { exports: {} }; const OpportunityCore = Opportunity;\n' +
    core + '\nreturn module.exports; })();\nexport default createWorker(Lab, ' + JSON.stringify(assets) + ');\n';
  checkSource(js, 'module');
  return js;
}

export function migrations() {
  const files = readdirSync(join(root, 'drizzle')).filter(name => name.endsWith('.sql')).sort();
  if (!files.length || files.some(name => !/^\d{4}_[a-z0-9_]+\.sql$/.test(name))) throw Error('Check drizzle/*.sql');
  return files.map(name => [name, read('drizzle/' + name)]);
}

// Never delete unrelated files. Old static output, secrets, links and stale
// migrations in dist would otherwise be accidentally included in the archive.
function checkOutput(base, expected) {
  const stat = lstatSync(base, { throwIfNoEntry: false });
  if (!stat) return;
  if (!stat.isDirectory()) throw Error('Expected dist to be a directory');
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    if (entry.isDirectory() && expected.some(path => path.startsWith(entry.name + '/'))) {
      checkOutput(join(base, entry.name), expected.filter(path => path.startsWith(entry.name + '/'))
        .map(path => path.slice(entry.name.length + 1)));
    } else if (!entry.isFile() || !expected.includes(entry.name)) {
      throw Error('Use a clean dist directory before packaging. Unexpected path: ' + join(base, entry.name));
    }
  }
}

function build() {
  const config = JSON.parse(read('.openai/hosting.json'));
  if (config.static != null || config.d1 !== 'DB' || !config.project_id) {
    throw Error('Use the private Sites project manifest with project_id, d1: "DB" and no static setting.');
  }
  const outputs = new Map([
    ['server/index.js', compileWorker()],
    ['.openai/hosting.json', JSON.stringify(config, null, 2) + '\n'],
    ...migrations().map(([name, sql]) => ['.openai/drizzle/' + name, sql])
  ]);
  const dist = join(root, 'dist');
  checkOutput(dist, [...outputs.keys()]);
  mkdirSync(join(dist, 'server'), { recursive: true });
  mkdirSync(join(dist, '.openai/drizzle'), { recursive: true });
  for (const [file, content] of outputs) writeFileSync(join(dist, file), content);
  console.log('Verified Worker: ' + [...outputs.keys()].join(', '));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) build();
