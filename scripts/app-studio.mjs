import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import S from '../app-studio.js';
import F from '../app-feedback.js';
import pilot from '../app-pilot.js';

const win = process.platform === 'win32';
function has(name) {
  const paths = (process.env.PATH || '').split(delimiter).filter(Boolean);
  return paths.some((folder) =>
    (win ? ['.exe', '.cmd', '.bat', '.ps1'] : ['']).some((ext) =>
      statSync(join(folder, name + ext), { throwIfNoEntry: false })?.isFile()
    )
  );
}
export function doctor() {
  const env = process.env,
    local = env.LOCALAPPDATA;
  const vswhere =
    win &&
    env['ProgramFiles(x86)'] &&
    join(env['ProgramFiles(x86)'], 'Microsoft Visual Studio', 'Installer', 'vswhere.exe');
  const visual = !!(
    vswhere &&
    existsSync(vswhere) &&
    spawnSync(
      vswhere,
      [
        '-products',
        '*',
        '-requires',
        'Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
        '-property',
        'installationPath'
      ],
      { windowsHide: true, encoding: 'utf8', timeout: 5000 }
    ).stdout?.trim()
  );
  const android = [
    env.ANDROID_HOME,
    env.ANDROID_SDK_ROOT,
    local && join(local, 'Android', 'Sdk'),
    env.HOME && join(env.HOME, 'Android', 'Sdk')
  ].filter(Boolean);
  return {
    ok: true,
    platform: process.platform,
    node: process.versions.node,
    git: has('git'),
    codex: has('codex'),
    antigravity:
      has('antigravity-ide') ||
      has('agy') ||
      has('antigravity') ||
      !!(local && existsSync(join(local, 'Programs', 'Antigravity IDE', 'Antigravity IDE.exe'))),
    flutter: has('flutter'),
    windowsCpp: visual,
    androidPlatformTools:
      has('adb') || android.some((p) => existsSync(join(p, 'platform-tools', win ? 'adb.exe' : 'adb'))),
    note: 'Kiểm tra sơ bộ theo PATH và vị trí phổ biến. Chạy flutter doctor -v trên máy phát triển trước khi tạo nguyên mẫu.'
  };
}
function load(path) {
  if (statSync(path).size > 12000000) throw Error('file_too_large');
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
}
export function dashboard(session) {
  const asset = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const initial =
    'globalThis.AppStudioInitial=' + JSON.stringify(S.normalize(session)).replaceAll('<', '\\u003c') + ';';
  return asset('app-studio.html')
    .replace(
      '<link rel="stylesheet" href="./app-studio.css">',
      () => '<style>' + asset('app-studio.css') + '</style>'
    )
    .replace(
      /<script src="\.\/(app-[\w-]+\.js)"><\/script>/g,
      (_, name) => '<script>' + (name === 'app-pilot.js' ? initial : asset(name)) + '</script>'
    )
    .replace(/<nav>.*?<\/nav>/, '<nav>OneLab · Xưởng ứng dụng ngoại tuyến</nav>');
}
function preview(session) {
  const state = S.summary(session);
  return { ...state, files: state.canHandOff ? S.pack(session) : {} };
}
export function studioTool(args) {
  const { demo, data, study, agent, feedback, focus } = args;
  if (
    Object.keys(args).some((k) => !['demo', 'data', 'study', 'agent', 'feedback', 'focus'].includes(k)) ||
    Number(!!data) + Number(demo === true) !== 1
  )
    throw Error('choose_one_source');
  // MCP previews are for planning only. They cannot approve, run commands or write files.
  const research = demo ? pilot : data;
  let session = S.create(research, study, agent);
  if (feedback) session = S.attach(session, feedback, focus);
  else if (focus) throw Error('feedback_required');
  return { ok: true, ...preview(session) };
}
export function studioCommand(flags) {
  try {
    const allowed = [
      'feedback',
      'focus',
      'app',
      'features',
      'doctor',
      'demo',
      'file',
      'session',
      'study',
      'agent',
      'out',
      'sync',
      'result',
      'decision',
      'qa',
      'html',
      'repos'
    ];
    if (
      Object.entries(flags).some(
        ([k, v]) =>
          !allowed.includes(k) || (['doctor', 'demo', 'repos'].includes(k) ? v !== true : typeof v !== 'string')
      )
    )
      throw Error('invalid_studio_options');
    if (flags.doctor || flags.repos) {
      if (Object.keys(flags).length !== 1) throw Error('unexpected_options');
      return { exitCode: 0, json: flags.doctor ? doctor() : { ok: true, repos: S.sources } };
    }
    if ([flags.demo, flags.file, flags.session].filter(Boolean).length !== 1) throw Error('choose_one_source');
    if (
      (flags.app && !flags.feedback?.toLowerCase().endsWith('.csv')) ||
      (flags.result && (flags.feedback || flags.focus || flags.features)) ||
      (flags.session && flags.study) ||
      (!flags.session && (flags.sync || flags.result)) ||
      (flags.result && (!flags.decision || flags.agent || flags.sync)) ||
      (!flags.result && (flags.decision || flags.qa)) ||
      (flags.decision && !['accept', 'revise', 'back'].includes(flags.decision))
    )
      throw Error('invalid_transition');
    let session = flags.session
      ? S.normalize(load(flags.session))
      : S.create(flags.demo ? pilot : load(flags.file), flags.study, flags.agent);
    if (flags.sync) session = S.refresh(session, load(flags.sync));
    if (flags.feedback || flags.focus || flags.features) {
      const { s } = S.view(session);
      const text = (path) => {
        if (statSync(path).size > 4000000) throw Error('file_too_large');
        return readFileSync(path, 'utf8');
      };
      let ledger = session.feedback;
      if (flags.feedback) {
        const incoming =
          flags.feedback === 'demo'
            ? S.attach(session, 'demo').feedback
            : flags.feedback.toLowerCase().endsWith('.csv')
              ? F.fromCSV(text(flags.feedback), s, flags.app).data
              : load(flags.feedback);
        ledger = F.merge(ledger, incoming, s);
      }
      if (!ledger && flags.features) ledger = { version: F.version, study: s.id, rows: [] };
      if (!ledger) throw Error('feedback_required');
      if (flags.features) ledger = { ...ledger, matrix: F.fromFeatures(text(flags.features)) };
      session = S.attach(session, ledger, flags.focus);
    }
    if (flags.session && flags.agent && flags.agent !== session.agent) session = S.assign(session, flags.agent);
    if (flags.result)
      session = S.review(session, load(flags.result), flags.decision, flags.qa ? load(flags.qa) : null);
    if ((flags.result || flags.sync || (flags.session && flags.agent)) && !flags.out && !flags.html)
      throw Error('save_new_session');
    const status = S.summary(session);
    if (flags.html && flags.out) throw Error('choose_one_output');
    if (flags.html) {
      writeFileSync(flags.html, dashboard(session), { flag: 'wx', mode: 0o600 });
      return { exitCode: 0, json: { ok: true, ...status, privateDashboard: flags.html } };
    }
    if (!flags.out) return { exitCode: 0, json: { ok: true, ...status, prompt: S.prompt(session) } };
    const { files } = preview(session);
    const out = resolve(flags.out);
    mkdirSync(out, { mode: 0o700 });
    const write = (file, value) => writeFileSync(file, value + '\n', { flag: 'wx', mode: 0o600 });
    write(join(out, 'session.private.json'), JSON.stringify(session, null, 2));
    write(join(out, 'status.json'), JSON.stringify(status, null, 2));
    write(join(out, '.gitignore'), '*');
    if (status.canHandOff) {
      const target = join(out, 'handoff');
      mkdirSync(target, { mode: 0o700 });
      for (const [name, text] of Object.entries(files)) {
        const dir = name.split('/').slice(0, -1);
        if (dir.length) mkdirSync(join(target, ...dir), { recursive: true, mode: 0o700 });
        write(join(target, name), text);
      }
    }
    return {
      exitCode: 0,
      json: { ok: true, ...status, saved: flags.out, handoff: status.canHandOff ? 'handoff' : null }
    };
  } catch (e) {
    return {
      exitCode: 1,
      json: { ok: false, error: e instanceof SyntaxError ? 'invalid_json' : e.code || e.message }
    };
  }
}
