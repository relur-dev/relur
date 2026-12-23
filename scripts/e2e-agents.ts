/**
 * End-to-end test of a second agent (spec §22) with a fake `claude` and a
 * fake `agy` that behaves as Antigravity CLI 1.6.2 does (recorded live): its
 * id comes with the first prompt, its state only through the status line, its
 * transcript in steps. Adds Antigravity in Edit profile, creates a workspace
 * with it, follows its states (a permission prompt, Done), switches to Claude
 * and back with the handoff, and finds each conversation resumed.
 *
 *   tsx scripts/e2e-agents.ts [--dev] [--screenshots=<dir>] [extra Electron args…]
 */
import './lib/clean-env';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { appConfigDir } from '../src/main/paths';
import { createFixture } from '../src/main/test-support/git-fixtures';
import { SEED_CONFIG } from '../src/main/test-support/seed-config';
import { HANDOFF_FILE, HISTORY_FILE, SUMMARY_FILE } from '../src/shared/handoff';
import {
  chooseFromNextContextMenu,
  clickButtonText,
  clickLabel,
  launchApp,
  openContextMenu,
  pressKey,
  pressShortcut,
  type RunningApp,
  readJsonLines,
  screenshot,
  sleep,
  submitDialog,
  typeInField,
  typeInTerminal,
  withDisplayEnv,
} from './lib/app-driver';

const args = process.argv.slice(2);
const screenshotDir = args.find((a) => a.startsWith('--screenshots='))?.split('=')[1];
const devMode = args.includes('--dev');
const electronArgs = args.filter((a) => !a.startsWith('--screenshots=') && a !== '--dev');

/** What both fakes share: arguments, a log of starts, prompts read from the terminal. */
const COMMON = `
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, execSync } = require('node:child_process');
const argv = process.argv.slice(2);
const arg = (name) => { const i = argv.indexOf(name); return i === -1 ? undefined : argv[i + 1]; };
const dir = path.join(process.env.HOME, 'fake-agents');
fs.mkdirSync(dir, { recursive: true });
const started = (name) => fs.appendFileSync(path.join(dir, name + '.jsonl'), JSON.stringify({ argv, cwd: process.cwd() }) + '\\n');
const onPrompt = (run) => {
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  let typed = '';
  process.stdin.on('data', (data) => {
    for (const c of data.toString('utf8').replace(/\\x1b\\[20[01]~/g, '')) {
      if (c === '\\r') { const text = typed; typed = ''; if (text) run(text); }
      else typed += c;
    }
  });
};
const now = () => new Date().toISOString();
`;

const FAKE_CLAUDE = `#!/usr/bin/env node
${COMMON}
if (argv[0] === '--version') { console.log('9.9.9 (Claude Code)'); process.exit(0); }
if (argv[0] === 'auth') {
  console.log(JSON.stringify({ loggedIn: true, email: 'test@example.com', configDirectory: process.env.CLAUDE_CONFIG_DIR || path.join(process.env.HOME, '.claude') }));
  process.exit(0);
}
started('claude');
const sid = arg('--resume') || arg('--session-id');
const helper = JSON.parse(fs.readFileSync(arg('--settings'), 'utf8')).hooks.Stop[0].hooks[0].command.match(/^'(.*)' hook/)[1];
const transcript = path.join(dir, sid + '.jsonl');
const hook = (event, payload) => execFileSync(helper, ['hook', event], {
  input: JSON.stringify({ session_id: sid, transcript_path: transcript, ...payload }), stdio: ['pipe', 'ignore', 'ignore'] });
const write = (e) => fs.appendFileSync(transcript, JSON.stringify({ timestamp: now(), ...e }) + '\\n');
const run = (prompt) => {
  hook('UserPromptSubmit', { prompt });
  const summary = prompt.match(/Write (\\S+handoff-summary\\.md)/);
  if (summary) fs.writeFileSync(path.join(process.cwd(), summary[1]), 'The summary\\n');
  write({ type: 'user', uuid: 'u' + Date.now(), message: { content: prompt } });
  write({ type: 'assistant', message: { id: 'm' + Date.now(), content: [{ type: 'text', text: 'Claude did: ' + prompt.slice(0, 40) }] } });
  hook('Stop', { last_assistant_message: 'Claude did: ' + prompt.slice(0, 40) });
  console.log('claude answered\\r');
};
onPrompt(run);
hook('SessionStart', { source: arg('--resume') ? 'resume' : 'startup' });
console.log('fake claude\\r');
const last = argv.at(-1);
if (last.includes(' ')) run(last);
`;

const FAKE_AGY = `#!/usr/bin/env node
${COMMON}
if (argv[0] === '--version') { console.log('1.6.2'); process.exit(0); }
if (argv[0] === 'login') {
  const login = path.join(dir, 'agy-login');
  if (argv[1] !== '--status') fs.writeFileSync(login, '');
  if (!fs.existsSync(login)) { console.error("Error: not signed in; run 'agy login' to sign in"); process.exit(1); }
  console.log('Signed in as test@example.com (Google OAuth).');
  process.exit(0);
}
started('agy');
if (arg('--print')?.includes('Give the title')) {
  const logs = path.join(process.env.HOME, '.gemini', 'antigravity-cli', 'brain', 'look', '.system_generated', 'logs');
  fs.mkdirSync(logs, { recursive: true });
  fs.writeFileSync(path.join(logs, 'transcript.jsonl'), [
    { step_index: 0, type: 'PLANNER_RESPONSE', status: 'DONE', tool_calls: [{ name: 'call_mcp_tool', args: {} }] },
    { step_index: 1, type: 'GENERIC', status: 'DONE', content: '{"summary":"Tidy the cart"}' },
  ].map((l) => JSON.stringify(l)).join('\\n'));
  console.log(JSON.stringify({ status: 'SUCCESS', conversation_id: 'look', structured_output: { title: 'Tidy the cart', missingTool: null } }));
  process.exit(0);
}
if (arg('--print')) {
  console.log(JSON.stringify({ status: 'SUCCESS', response: '', structured_output: {
    file: 'docs/specs/*/spec.md', matchField: 'branch', matchEquals: 'branch', statusField: 'status',
    statuses: [{ value: 'building', label: 'Building', kind: 'step' }, { value: 'done', label: 'Done', kind: 'final' }],
    startPrompt: '/team:check {id}', undetermined: [] } }));
  process.exit(0);
}
const settings = JSON.parse(arg('--settings'));
let id = arg('--conversation') || '';
const file = () => path.join(dir, 'agy-' + id + '.jsonl');
const line = (agent_state, more) => {
  try {
    execSync(settings.statusLine.command, {
      input: JSON.stringify({ agent_state, conversation_id: id, transcript_path: id ? file() : '', email: 'test@example.com',
        quota: { 'gemini-5h': { remaining_fraction: 0.58, reset_time: new Date(Date.now() + 3600e3).toISOString() } }, ...more }),
      stdio: ['pipe', 'ignore', 'ignore'] });
  } catch {}
};
const step = (type, more) => {
  const n = fs.existsSync(file()) ? fs.readFileSync(file(), 'utf8').trim().split('\\n').length : 0;
  fs.appendFileSync(file(), JSON.stringify({ step_index: n, type, status: 'DONE', created_at: now(), ...more }) + '\\n');
};
let waiting = false;
const finish = () => { waiting = false; line('working'); step('GENERIC', { content: 'ok' }); step('PLANNER_RESPONSE', { content: 'Antigravity finished' }); line('idle'); console.log('agy answered\\r'); };
const run = (prompt) => {
  if (waiting) return finish();
  if (!id) id = 'conv-' + process.pid;
  line('working');
  step('USER_INPUT', { content: '<USER_REQUEST>\\n' + prompt + '\\n</USER_REQUEST>\\n<ADDITIONAL_METADATA>\\nx\\n</ADDITIONAL_METADATA>' });
  if (prompt.includes('PERMISSION')) {
    step('PLANNER_RESPONSE', { tool_calls: [{ name: 'run_command', args: {} }] });
    waiting = true;
    line('tool_use', { tool_confirmation_pending: true });
    console.log('Requesting permission\\r');
  } else {
    step('PLANNER_RESPONSE', { content: 'Antigravity did: ' + prompt.slice(0, 40) });
    line('idle');
    console.log('agy answered\\r');
  }
};
onPrompt(run);
line('authenticating');
line('idle');
console.log('fake agy\\r');
if (arg('--prompt-interactive')) run(arg('--prompt-interactive'));
`;

async function main() {
  const fx = createFixture();
  let app: RunningApp | undefined;
  try {
    fs.writeFileSync(path.join(fx.root, '.zshrc'), '');
    const bin = path.join(fx.root, 'bin');
    fs.mkdirSync(bin, { recursive: true });
    const fakeClaude = path.join(bin, 'claude');
    fs.writeFileSync(fakeClaude, FAKE_CLAUDE, { mode: 0o755 });
    fs.writeFileSync(path.join(bin, 'agy'), FAKE_AGY, { mode: 0o755 });
    fs.mkdirSync(path.join(fx.root, '.local', 'bin'), { recursive: true });
    fs.mkdirSync(path.join(fx.root, '.claude'));
    fs.writeFileSync(path.join(fx.root, '.claude.json'), '{}');
    // A plain folder of skills, as a source.
    const skills = path.join(fx.root, 'team-skills');
    fs.mkdirSync(path.join(skills, 'check'), { recursive: true });
    fs.writeFileSync(
      path.join(skills, 'check', 'SKILL.md'),
      '---\nname: check\ndescription: Checks.\n---\nAsk with AskUserQuestion.\n',
    );
    const repo = fx.localRepo('api');
    const configDir = appConfigDir({ platform: process.platform, env: {}, homeDir: fx.root });
    const configFile = path.join(configDir, 'config.json');
    fs.mkdirSync(configDir, { recursive: true });
    const [work] = SEED_CONFIG.profiles;
    fs.writeFileSync(
      configFile,
      JSON.stringify({
        ...SEED_CONFIG,
        checkForUpdates: false,
        profiles: [
          {
            ...work,
            claude: { command: fakeClaude, args: [] },
            skills: [{ id: 'team', name: 'Team', kind: 'folder', path: skills }],
          },
        ],
        projects: [
          {
            id: 'api',
            profileId: 'work',
            name: 'api',
            repoPath: repo,
            remote: null,
            baseBranch: 'main',
          },
        ],
      }),
    );
    // `agy` is found by its name, as after the real installer.
    const env = withDisplayEnv({
      ...fx.env,
      PATH: `${bin}${path.delimiter}${fx.env.PATH ?? process.env.PATH}`,
    });
    fs.writeFileSync(path.join(fx.root, '.zshrc'), `export PATH="${bin}:$PATH"\n`);
    fs.writeFileSync(path.join(fx.root, '.zprofile'), `export PATH="${bin}:$PATH"\n`);
    fs.writeFileSync(path.join(fx.root, '.profile'), `export PATH="${bin}:$PATH"\n`);
    app = await launchApp({ env, dev: devMode, electronArgs });
    const { page, main: mainProcess } = app;
    const starts = (name: string) =>
      readJsonLines<{ argv: string[]; cwd: string }>(
        path.join(fx.root, 'fake-agents', `${name}.jsonl`),
      );
    const until = async (check: () => boolean, what: string, ms = 20_000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (check()) return;
      throw new Error(`timed out waiting for ${what}`);
    };
    const shown = `[...document.querySelectorAll('[data-terminal][data-connected]')].find((t) => t.offsetParent)`;
    const screen = `(() => { const b = (${shown})?.xterm.buffer.active; let s = ''; for (let y = 0; b && y < b.length; y++) s += b.getLine(y).translateToString(true) + '\\n'; return s; })()`;
    const row = `[...document.querySelectorAll('nav [data-nav-key^="w:"]')].find((b) => b.title.startsWith('AB-1'))`;
    const rowText = `((${row})?.closest('li, div')?.textContent ?? '') + ((${row})?.title ?? '') + [...((${row})?.querySelectorAll('[title],[aria-label]') ?? [])].map((e) => (e.title || '') + (e.getAttribute('aria-label') || '')).join(' ')`;
    const waitForState = (state: string) =>
      page.waitFor(
        `(${rowText}).toLowerCase().includes(${JSON.stringify(state.toLowerCase())})`,
        state,
      );

    // 1. Edit profile › Agents: Antigravity is off; turned on, it isn't signed in yet.
    const agyBox = `document.querySelector('[data-add-agent="antigravity"]')`;
    const cardText = `(document.querySelector('[data-agent-card="antigravity"]')?.textContent ?? '')`;
    const openAgents = async (profile: string) => {
      await chooseFromNextContextMenu(mainProcess, 'Edit profile…');
      await openContextMenu(page, `[aria-label="Select ${profile}"]`);
      await page.waitFor(`!!document.querySelector('[data-edit-tab="agents"]')`, 'Edit profile');
      await page.eval(`document.querySelector('[data-edit-tab="agents"]').click()`);
      await page.waitFor(`!!${agyBox}`, 'Agents');
    };
    await page.waitFor(
      `!!document.querySelector('[aria-label="New workspace in api"]')`,
      'the app',
    );
    await openAgents('Work');
    assert.equal(await page.eval(`${agyBox}.checked`), false);
    await page.eval(`${agyBox}.click()`);
    await page.waitFor(`${cardText}.includes('Antigravity not signed in')`, 'the check of agy');
    await screenshot(page, screenshotDir, 'agents-1-profile.png');
    assert.deepEqual(JSON.parse(fs.readFileSync(configFile, 'utf8')).profiles[0].agents, {
      default: 'claude',
      antigravity: {},
    });
    await pressKey(page, 'Escape');
    await page.waitFor(`!document.querySelector('dialog[open]')`, 'Edit profile closed');

    // 1b. New workspace offers only agents that are signed in; Set up signs in to the other.
    assert.equal(
      await page.eval(`!!document.querySelector('[data-setup-warning]')`),
      false,
      'one ready agent is enough',
    );
    await clickLabel(page, 'New workspace in api');
    await page.waitFor(
      `!!document.querySelector('[data-agent-not-ready="antigravity"]')`,
      'Antigravity not ready',
    );
    assert.equal(await page.eval(`!!document.querySelector('[name="ws-agent"]')`), false);
    await screenshot(page, screenshotDir, 'agents-1b-not-ready.png');
    await clickButtonText(
      page,
      'Set up',
      `document.querySelector('[data-agent-not-ready="antigravity"]')`,
    );
    const block = `document.querySelector('[data-agent-setup="antigravity"]')`;
    await page.waitFor(`(${block}?.innerText ?? '').includes('agy login')`, 'its setup');
    await screenshot(page, screenshotDir, 'agents-1c-setup.png');
    await clickButtonText(page, 'Sign in', block);
    await page.waitFor(`${block}?.dataset.passed === 'true'`, 'Antigravity signed in');
    assert.equal(
      await page.eval(`document.querySelector('[data-agent-setup="claude"]').dataset.passed`),
      'true',
    );
    await openAgents('Work');
    await page.waitFor(`${cardText}.includes('Signed in as test@example.com')`, 'signed in');
    await page.eval(`document.querySelector('[data-edit-tab="skills"]').click()`);
    await page.waitFor(
      `(document.querySelector('[data-claude-only]')?.textContent ?? '').includes('AskUserQuestion')`,
      'the skill marked as using Claude-only features',
    );
    await pressKey(page, 'Escape');
    await page.waitFor(`!document.querySelector('dialog[open]')`, 'Edit profile closed');

    // 2. A workspace with Antigravity: its settings, note and skills are for the session only.
    await clickLabel(page, 'New workspace in api');
    await page.waitFor(
      `document.querySelectorAll('dialog[open] [name="ws-agent"]').length === 2`,
      'the Agent field',
    );
    assert.equal(
      await page.eval(`document.querySelector('[name="ws-agent"]:checked').value`),
      'claude',
    );
    await page.eval(`document.querySelector('[name="ws-agent"][value="antigravity"]').click()`);
    await screenshot(page, screenshotDir, 'agents-1d-new-workspace.png');
    await typeInField(page, '#ws-task', 'AB-1 Agents', false);
    await sleep(600);
    await submitDialog(page);
    await page.waitFor(`(${screen}).includes('fake agy')`, 'Antigravity started');
    const first = starts('agy')[0] as { argv: string[]; cwd: string };
    const context = first.argv[first.argv.indexOf('--add-dir') + 1] as string;
    assert.ok(!first.argv.includes('--conversation'), 'a new conversation');
    const settings = JSON.parse(first.argv[first.argv.indexOf('--settings') + 1] as string);
    assert.ok(settings.trustedWorkspaces.includes(first.cwd), 'the worktree is trusted');
    assert.match(
      fs.readFileSync(path.join(context, 'AGENTS.md'), 'utf8'),
      /git worktree of the task/,
    );
    assert.ok(
      fs.existsSync(
        path.join(context, '.agents', 'plugins', 'team', 'skills', 'check', 'SKILL.md'),
      ),
      'the skill source is there',
    );

    // 3. Its states come from the status line.
    await typeInTerminal(page, 'ask PERMISSION please');
    await waitForState('permission');
    await typeInTerminal(page, 'y');
    await page.waitFor(`(${screen}).includes('agy answered')`, 'the answer');
    await sleep(500);
    await screenshot(page, screenshotDir, 'agents-2-done.png');
    await page.waitFor(
      `(document.querySelector('[data-usage]')?.textContent ?? '').includes('42%')`,
      "Antigravity's plan usage",
    );

    // 4. Switch to Claude: it gets the handoff, in the same worktree.
    // By the header's button, which names the agent at work, or by the menu's item.
    const agentButton = `document.querySelector('[data-switch-agent]')`;
    const switchTo = async (name: string, mode = 'recent', by: 'button' | 'menu' = 'button') => {
      if (by === 'menu') {
        await chooseFromNextContextMenu(mainProcess, `Switch to ${name}…`);
        await clickLabel(page, 'Workspace menu');
      } else {
        const now = name === 'Claude' ? 'Antigravity' : 'Claude';
        await page.waitFor(
          `${agentButton}?.innerText.startsWith('${now}')`,
          `${now} on the button`,
        );
        assert.equal(
          await page.eval(`${agentButton}.title`),
          `${now} works in this workspace. Switch to ${name}…`,
        );
        await page.eval(`${agentButton}.click()`);
      }
      await page.waitFor(
        `(document.querySelector('#handoff-prompt')?.value ?? '').includes('handoff.md')`,
        `Switch to ${name}`,
      );
      if (mode !== 'recent') {
        await page.eval(`document.querySelector('[name="handoff-mode"][value="${mode}"]').click()`);
        await page.waitFor(
          `(document.querySelector('#handoff-prompt')?.value ?? '').includes('handoff-${mode}.md')`,
          `the prompt for ${mode}`,
        );
      }
      await screenshot(page, screenshotDir, `agents-switch-${name}.png`);
      await submitDialog(page);
      await page.waitFor(`!document.querySelector('dialog[open]')`, `switched to ${name}`, 30_000);
    };
    await switchTo('Claude');
    await until(() => starts('claude').length === 1, 'Claude started');
    const claude = starts('claude')[0] as { argv: string[]; cwd: string };
    assert.equal(claude.cwd, first.cwd, 'the same worktree');
    assert.match(claude.argv.at(-1) ?? '', /You take over this task from Antigravity CLI/);
    const handoff = () => fs.readFileSync(path.join(first.cwd, HANDOFF_FILE), 'utf8');
    assert.match(handoff(), /ask PERMISSION please/);
    assert.match(handoff(), /Antigravity finished/);
    await page.waitFor(`(${screen}).includes('claude answered')`, "Claude's answer");
    await typeInTerminal(page, 'second thing');
    await page.waitFor(`(${screen}).split('claude answered').length > 2`, 'the second answer');
    await sleep(500);

    // 5. And back: Antigravity's own conversation, with only what came since.
    await switchTo('Antigravity', 'recent', 'menu');
    await until(() => starts('agy').length === 2, 'Antigravity started again');
    const back = starts('agy')[1] as { argv: string[] };
    assert.match(back.argv[back.argv.indexOf('--conversation') + 1] ?? '', /^conv-/);
    assert.match(back.argv.at(-1) ?? '', /since your last message/);
    assert.match(handoff(), /second thing/);
    const history = fs.readFileSync(path.join(first.cwd, HISTORY_FILE), 'utf8');
    assert.ok(!history.includes('PERMISSION'), 'nothing it knows already');

    // 6. Claude again: it resumes the conversation it had.
    await page.waitFor(`(${screen}).includes('agy answered')`, "Antigravity's answer");
    await sleep(500);
    await switchTo('Claude');
    await until(() => starts('claude').length === 2, 'Claude started again');
    const again = starts('claude')[1] as { argv: string[] };
    assert.equal(
      again.argv[again.argv.indexOf('--resume') + 1],
      claude.argv[claude.argv.indexOf('--session-id') + 1],
      'the same conversation',
    );
    // 7. With a summary by Claude; and Antigravity can't be removed while a workspace uses it.
    await page.waitFor(`(${screen}).includes('claude answered')`, "Claude's last answer");
    await sleep(500);
    await switchTo('Antigravity', 'summary');
    assert.equal(fs.readFileSync(path.join(first.cwd, SUMMARY_FILE), 'utf8'), 'The summary\n');
    await until(() => starts('agy').length === 3, 'Antigravity started a third time');
    assert.match(starts('agy')[2]?.argv.at(-1) ?? '', /handoff-summary\.md/);
    await openAgents('Work');
    await page.eval(`${agyBox}.click()`);
    await page.waitFor(
      `(document.querySelector('[data-profile-agents]')?.textContent ?? '').includes('1 workspace uses Antigravity')`,
      'the refusal',
    );
    assert.equal(await page.eval(`${agyBox}.checked`), true);
    await pressKey(page, 'Escape');
    await page.waitFor(`!document.querySelector('dialog[open]')`, 'Edit profile closed');

    // 8. A new profile: the agents signed in to are ticked; one without Claude Code works.
    await clickLabel(page, 'New profile');
    await page.waitFor(`!!document.querySelector('#profile-name')`, 'New profile');
    await typeInField(page, '#profile-name', 'Solo', false);
    await submitDialog(page);
    await page.waitFor(
      `[...document.querySelectorAll('[data-add-agent]')].filter((b) => b.checked).length === 2`,
      'both agents ticked',
    );
    await screenshot(page, screenshotDir, 'agents-3-wizard.png');
    await page.eval(`document.querySelector('[data-add-agent="claude"]').click()`);
    await submitDialog(page);
    await page.waitFor(`${block}?.dataset.passed === 'true'`, 'the setup check of Solo');
    assert.equal(
      await page.eval(`document.querySelectorAll('[data-agent-setup]').length`),
      1,
      'only its own agent is checked',
    );
    await submitDialog(page);
    await page.waitFor(
      `(document.querySelector('dialog[open]')?.innerText ?? '').includes('Open Solo')`,
      'the done step',
    );
    await submitDialog(page);
    await page.waitFor(`!document.querySelector('dialog[open]')`, 'the wizard closed');
    assert.deepEqual(JSON.parse(fs.readFileSync(configFile, 'utf8')).profiles[1].agents, {
      default: 'antigravity',
      claude: false,
      antigravity: {},
    });

    // 9. Start … here is the profile's agent (spec §22.1): on Home it types its
    // command, in a project it starts in the main checkout with the same settings.
    const agyStarts = starts('agy').length;
    await pressShortcut(page, 'startClaude');
    await until(() => starts('agy').length === agyStarts + 1, 'agy typed on Home');
    await page.eval(`document.querySelector('[aria-label="Select Work"]').click()`);
    await openAgents('Work');
    await page.eval(`document.querySelector('[data-default-agent="antigravity"]').click()`);
    await until(
      () =>
        JSON.parse(fs.readFileSync(configFile, 'utf8')).profiles[0].agents.default ===
        'antigravity',
      'Antigravity as the default',
    );
    await pressKey(page, 'Escape');
    await page.waitFor(`!document.querySelector('dialog[open]')`, 'Edit profile closed');
    await page.eval(
      `document.querySelector('[data-project="api"] button:not([aria-label])').click()`,
    );
    await clickButtonText(page, 'Start Antigravity here');
    await until(() => starts('agy').length === agyStarts + 2, 'agy in the main checkout');
    const here = starts('agy').at(-1) as { argv: string[]; cwd: string };
    assert.equal(fs.realpathSync(here.cwd), fs.realpathSync(repo), 'the main checkout');
    assert.ok(here.argv.includes('--settings') && here.argv.includes('--add-dir'));
    assert.ok(!here.argv.includes('--conversation'));
    await page.waitFor(
      `[...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.includes('Antigravity'))`,
      'its tab',
    );
    await screenshot(page, screenshotDir, 'agents-4-here.png');

    // 10. Set up from my skills with Antigravity (spec §13.10): it gets the text, and no access.
    const worktree = (starts('agy')[0] as { cwd: string }).cwd;
    const branch = execFileSync('git', ['branch', '--show-current'], {
      cwd: worktree,
      encoding: 'utf8',
    }).trim();
    fs.mkdirSync(path.join(worktree, 'docs', 'specs', 'one'), { recursive: true });
    fs.writeFileSync(
      path.join(worktree, 'docs', 'specs', 'one', 'spec.md'),
      `---\nbranch: ${branch}\nstatus: building\n---\n`,
    );
    await openAgents('Work');
    await page.eval(`document.querySelector('[data-edit-tab="workflow"]').click()`);
    await page.waitFor(`!!document.querySelector('#setup-workspace')`, 'the setup panel');
    await clickButtonText(
      page,
      'Propose a workflow',
      `document.querySelector('[data-setup-from-skills]')`,
    );
    await page.waitFor(`!!document.querySelector('[data-draft-notice]')`, 'the proposal');
    assert.equal(await page.eval(`document.querySelector('#wf-start').value`), '/team:check {id}');
    const asked = starts('agy').at(-1) as { argv: string[]; cwd: string };
    const prompt = asked.argv[asked.argv.indexOf('--print') + 1] as string;
    assert.match(prompt, /Ask with AskUserQuestion/, "the skill's text");
    assert.match(prompt, /status: building/, "the status file's text");
    assert.equal(asked.argv[asked.argv.indexOf('--agent') + 1], 'answer-only');
    assert.notEqual(asked.cwd, worktree);
    assert.equal(fs.existsSync(asked.cwd), false, 'its folder is removed');
    await screenshot(page, screenshotDir, 'agents-5-proposal.png');

    // 11. A task lookup that asks Antigravity (spec §13.7), held to the one tool.
    await page.eval(`document.querySelector('[data-edit-tab="lookup"]').click()`);
    await page.waitFor(`!!document.querySelector('[data-lookup-fields]')`, 'Task lookup');
    await page.eval(
      `[...document.querySelectorAll('[data-lookup-fields] label')].find((l) => l.textContent === 'Ask Antigravity').querySelector('input').click()`,
    );
    await typeInField(page, '#lookup-tools', 'tracker/getIssue', false);
    await typeInField(page, '[aria-label="Task id to test"]', 'AB-7', false);
    await clickButtonText(page, 'Test', `document.querySelector('[data-lookup-fields]')`);
    await page.waitFor(
      `document.querySelector('[data-lookup-result]')?.innerText === '✓ Tidy the cart'`,
      'the title from Antigravity',
    );
    const looked = (starts('agy').at(-1) as { argv: string[] }).argv;
    assert.deepEqual(
      JSON.parse(looked[looked.indexOf('--settings') + 1] as string).permissions.allow,
      ['mcp(tracker/getIssue)'],
    );
    await screenshot(page, screenshotDir, 'agents-6-lookup.png');
    await clickButtonText(page, 'Save task lookup', `document.querySelector('dialog[open]')`);
    await page.waitFor(`!document.querySelector('dialog[open]')`, 'the lookup saved');
    assert.equal(
      JSON.parse(fs.readFileSync(configFile, 'utf8')).profiles[0].taskLookup.agent,
      'antigravity',
    );
    assert.equal(page.errors.length, 0, page.errors.join('\n'));
    console.log(`e2e agents test passed (${devMode ? 'dev server' : 'production build'})`);
  } catch (error) {
    if (app) await screenshot(app.page, screenshotDir, 'agents-failure.png').catch(() => {});
    throw error;
  } finally {
    await app?.stop();
    fx.cleanup();
  }
}

main().catch((error) => {
  console.error(`e2e agents test failed: ${error instanceof Error ? error.stack : error}`);
  process.exit(1);
});
