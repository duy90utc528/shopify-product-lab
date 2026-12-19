import { constants, copyFileSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  renameSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createPlannerWeb } from '../server/planner-web.mjs';

const planner = createPlannerWeb();
const maxCaptureSize = 45000;
export const plannerFileLimit = 2 * maxCaptureSize + 2;
export const localDataDirectory = () => resolve(process.env.ONELAB_LOCAL_DATA_DIR || join(homedir(), '.onelab'));
export function plannerCaptureFile(directory) {
  const custom = process.env.ONELAB_PLANNER_CURL_FILE;
  return { path: custom || (directory && join(directory, 'planner-capture.txt')), optional: !custom };
}
export const plannerMessages = {
  loaded: 'Keyword Planner file read. Run a lookup in OneLab to verify the Google session.',
  unreadable: 'Keyword Planner could not read the configured file.',
  missing: 'Keyword Planner is waiting for planner-capture.txt in the OneLab workspace folder, or a file set by ONELAB_PLANNER_CURL_FILE.',
  capture_format: 'Keyword Planner needs one complete request copied as cURL (cmd or bash) from DevTools.',
  response_body: 'Keyword Planner needs the request from Network. The pasted file contains a response. Use Copy as cURL.',
  cookie_export: 'The cookie export is missing the request body and XSRF token. Copy the Batch request as cURL from DevTools.',
  multiple_requests: 'Keyword Planner needs one cURL command. Keep the Batch request that returned keyword ideas.',
  wrong_endpoint: 'Keyword Planner needs the Batch request from Discover new keywords.',
  wrong_scope: 'Keyword Planner needs United States, English and Google Search.',
  unsupported_request: 'Keyword Planner needs a fresh request captured when submitting one keyword from the Planner home screen.'
};

function parseCapture(source, browserInstall) {
  const text = source.replace(/^\uFEFF/, '').trim();
  if (text.startsWith('{')) {
    try {
      const value = JSON.parse(text);
      const keys = ['url', 'form', 'cookie', 'xsrf', 'buildVersion'];
      if (Object.keys(value).length !== keys.length || keys.some(key => typeof value[key] !== 'string'))
        return { status: 'capture_format' };
      const session = JSON.stringify(Object.fromEntries(keys.map(key => [key, value[key]])));
      if (browserInstall) {
        const prepared = planner.prepareBrowserCapture(session);
        if (prepared.session) {
          if (Buffer.byteLength(prepared.session, 'utf8') > maxCaptureSize) return { status: 'unreadable' };
          return { ...prepared, source: prepared.session };
        }
        return prepared;
      }
      const status = planner.configuration(session);
      return status === 'loaded' ? { status, session } : { status };
    } catch { return { status: 'capture_format' }; }
  }
  if (text.startsWith(")]}'")) return { status: 'response_body' };
  if (text.startsWith('[')) {
    try {
      const entries = JSON.parse(text);
      if (Array.isArray(entries) && entries.some(entry => typeof entry?.name === 'string' && typeof entry?.domain === 'string' && typeof entry?.value === 'string'))
        return { status: 'cookie_export' };
    } catch { return { status: 'capture_format' }; }
  }
  const commands = text.match(/^[ \t]*curl(?:\.exe)?(?=[ \t])/gim) ?? [];
  if (commands.length > 1) return { status: 'multiple_requests' };
  if (commands.length !== 1 || !/^curl(?:\.exe)?[ \t]/i.test(text)) return { status: 'capture_format' };

  // DevTools cmd syntax escapes literal quotes and shell metacharacters with a caret.
  const command = /^curl(?:\.exe)?[ \t]+(?:--url[ \t]+)?\^"/i.test(text) ?
    text.replace(/\^([^\r\n])/g, '$1') : text;
  const url = /^curl(?:\.exe)?[ \t]+(?:--url[ \t]+)?(["'])([^"'\r\n]+)\1/i.exec(command)?.[2];
  const fields = {};
  const optionFields = { '--data-raw': 'form', '-b': 'cookie', '--cookie': 'cookie' };
  const headerFields = { 'x-framework-xsrf-token': 'xsrf', 'build-version': 'buildVersion', cookie: 'cookie' };
  const options = command.matchAll(/^[ \t]*(--data-raw|-b|--cookie|-H|--header)[ \t]+(["'])([^\r\n]*?)\2[ \t]*[\\^]?[ \t]*$/gim);
  for (const [, option, quote, quoted] of options) {
    const value = quote === "'" ? quoted.replace(/'\\''|'"'"'/g, "'") : quoted;
    const flag = option.toLowerCase();
    const header = flag === '-h' || flag === '--header' ?
      /^(x-framework-xsrf-token|build-version|cookie):[ \t]*(.+)$/i.exec(value) : null;
    const key = header ? headerFields[header[1].toLowerCase()] : optionFields[flag];
    if (!key) continue;
    if (Object.hasOwn(fields, key)) return { status: 'capture_format' };
    fields[key] = header?.[2] ?? value;
  }
  const { form, cookie, xsrf, buildVersion } = fields;
  const session = JSON.stringify({ url, form, cookie, xsrf, buildVersion });
  const status = planner.configuration(session);
  return status === 'loaded' ? { status, session } : { status };
}

function decodeCapture(bytes, browserInstall = false) {
  try {
    if (bytes.length > plannerFileLimit) return { status: 'unreadable' };
    const bom = bytes.length >= 2 ? bytes.readUInt16BE(0) : 0;
    const encoding = bom === 0xfffe ? 'utf-16le' : bom === 0xfeff ? 'utf-16be' : 'utf-8';
    if (bytes.length > (encoding === 'utf-8' ? maxCaptureSize : 2 * maxCaptureSize + 2))
      return { status: 'unreadable' };
    const source = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    if (Buffer.byteLength(source, 'utf8') > maxCaptureSize) return { status: 'unreadable' };
    const result = parseCapture(source, browserInstall);
    return result.status === 'loaded' ? { source, ...result } : result;
  } catch {
    return { status: 'unreadable' };
  }
}

function readCapture(path, optional) {
  if (!path) return { status: 'missing' };
  try {
    const file = statSync(path);
    if (!file.isFile() || file.size > plannerFileLimit) return { status: 'unreadable' };
    return decodeCapture(readFileSync(path));
  } catch (error) {
    return { status: optional && error.code === 'ENOENT' ? 'missing' : 'unreadable' };
  }
}

export function loadPlannerCapture(path, optional = false) {
  const { status, session } = readCapture(path, optional);
  return status === 'loaded' ? { status, session } : { status };
}

function installCapture(capture, path, replace) {
  if (capture.status !== 'loaded') return capture.status;
  const target = resolve(path);
  const folder = dirname(target);
  let temporary;
  try {
    let existing;
    try { existing = lstatSync(target); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (existing && !existing.isFile()) return 'invalid_target';
    if (existing && loadPlannerCapture(target).session === capture.session) return 'already_installed';
    if (existing && !replace) return 'target_exists';

    mkdirSync(folder, { recursive: true, mode: 0o700 });
    temporary = mkdtempSync(join(folder, '.onelab-planner-'));
    const staged = join(temporary, 'session.txt');
    writeFileSync(staged, capture.source, { mode: 0o600, flag: 'wx' });
    if (replace) renameSync(staged, target);
    else {
      try { linkSync(staged, target); }
      catch (error) {
        if (!['ENOTSUP', 'ENOSYS', 'EPERM'].includes(error.code)) throw error;
        copyFileSync(staged, target, constants.COPYFILE_EXCL);
      }
    }
    return 'installed';
  } catch (error) {
    return error.code === 'EEXIST' ? 'target_exists' : 'install_failed';
  } finally {
    if (temporary) {
      try {
        rmSync(join(temporary, 'session.txt'), { force: true });
        rmdirSync(temporary);
      } catch {
        console.error('OneLab could not remove the temporary Planner file in the capture directory.');
        process.exitCode = 1;
      }
    }
  }
}

export function installPlannerFile(bytes, target) {
  return installCapture(decodeCapture(bytes, true), target, true);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const install = args[0] === '--install';
  const input = install ? args[1] : args[0];
  const replace = install && args[2] === '--replace';
  if (!input || args.length !== (install ? (replace ? 3 : 2) : 1)) {
    console.error(install ? 'Usage: npm run install-planner -- "<path to the copied cURL text>" [--replace]' :
      'Usage: npm run check-planner -- "<path to the copied cURL text>"');
    process.exitCode = 2;
  } else {
    const status = install ? installCapture(readCapture(input), plannerCaptureFile(localDataDirectory()).path, replace) : loadPlannerCapture(input).status;
    const success = ['loaded', 'installed', 'already_installed'].includes(status);
    const messages = { ...plannerMessages,
      installed: 'Keyword Planner file installed. Open OneLab or choose Reload Google session file before the next lookup.',
      already_installed: 'This Keyword Planner setup is already installed. Reload the session file in OneLab to use it.',
      target_exists: 'A Keyword Planner file is already installed. Use --replace to install this file in its place.',
      invalid_target: 'The configured Keyword Planner path must point to a regular file.',
      install_failed: 'OneLab could not install the Keyword Planner file. Check access to the configured directory.',
    };
    const print = success ? console.log : console.error;
    print(messages[status]);
    if (!success) process.exitCode = 1;
  }
}
