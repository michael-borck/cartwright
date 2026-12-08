// Where parts came from, and the licence notice on pages and in code.
import { describe, expect, it } from 'vitest';
import { generate } from './codegen';
import { compile } from './compile-core';
import { licenceNotice } from './licence';
import { addSource, defaultProject } from './project';
import { landingPage } from './share';
import { normalize } from './storage';

describe('sources', () => {
  it('replaces an older copy of the same part and keeps the rest', () => {
    const p = defaultProject();
    addSource(p.share, { key: 'learn-player', kind: 'cartridge', what: 'The player sprite', from: 'a.bin' });
    addSource(p.share, { key: 'learn-screen', kind: 'cartridge', what: 'The background', from: 'a.bin' });
    addSource(p.share, { key: 'learn-player', kind: 'cartridge', what: 'The player sprite', from: 'b.bin' });
    expect(p.share.sources.map((s) => s.from)).toEqual(['b.bin', 'a.bin']);
    const loaded = normalize(JSON.parse(JSON.stringify(p)));
    expect(loaded.share.sources).toEqual(p.share.sources);
  });

  it('go in the landing page credits, with a note that copied parts are not covered', () => {
    const p = defaultProject();
    p.share.licence = { code: 'MIT', art: 'CC-BY-4.0' };
    addSource(p.share, { key: 'learn-screen', kind: 'cartridge', what: 'The background', from: 'Copied from river.bin' });
    const page = landingPage({ project: p, rom: new Uint8Array(4096), player: '' });
    expect(page).toContain('<li>The background: Copied from river.bin</li>');
    expect(page).toContain('https://creativecommons.org/licenses/by/4.0/');
    expect(page).toMatch(/belong to their owners/);
  });
});

describe('the licence notice', () => {
  it('says all rights reserved until a licence is chosen', () => {
    const p = defaultProject();
    p.share.author = 'Sam';
    expect(licenceNotice(p, 2026)).toEqual(['Copyright 2026 Sam.', 'All rights reserved.']);
  });

  it('names the program and the art separately, and builds in the code', () => {
    const p = defaultProject();
    p.share.author = 'Sam';
    p.share.licence = { code: 'MIT', art: 'CC-BY-SA-4.0' };
    expect(licenceNotice(p, 2026).join(' ')).toMatch(/MIT licence.*CC BY-SA 4.0/);
    const source = generate(p).source;
    expect(source).toMatch(/rem Copyright \d{4} Sam\./);
    expect(source).toContain('CC BY-SA 4.0');
    expect(compile(source).ok).toBe(true);
  });

  it('leaves the code alone when nothing is set', () => {
    expect(generate(defaultProject()).source).not.toMatch(/rem Copyright/);
  });
});
