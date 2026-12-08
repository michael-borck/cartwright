// What a game's licence choice means, in plain words, and the notice that
// goes on its pages and in its code. Cartwright itself is GPL-3.0, but that
// does not reach the games it makes: the code it writes is the designer's,
// and batari Basic's licence says games made with it may be licensed however
// the author wishes.
import type { ArtLicence, CodeLicence, Project } from './project';

export interface LicenceInfo {
  name: string;
  url: string;
  /** What it lets other people do, in a few words. */
  means: string;
}

export const LICENCE_INFO: Record<CodeLicence | ArtLicence, LicenceInfo> = {
  none: {
    name: 'All rights reserved',
    url: '',
    means: 'people can play the copy you share, but need your permission to copy, change or pass it on',
  },
  MIT: {
    name: 'MIT licence',
    url: 'https://opensource.org/license/mit',
    means: 'anyone may use, change and share it, even for money, if they keep your copyright notice',
  },
  'GPL-3.0-or-later': {
    name: 'GNU GPL 3.0 or later',
    url: 'https://www.gnu.org/licenses/gpl-3.0.html',
    means: 'anyone may use, change and share it, but changed versions they share must also be GPL, with their source',
  },
  'CC0-1.0': {
    name: 'CC0 (public domain)',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    means: 'you give up your rights, so anyone may do anything with it',
  },
  'CC-BY-4.0': {
    name: 'CC BY 4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
    means: 'anyone may use and change them, even for money, if they credit you',
  },
  'CC-BY-SA-4.0': {
    name: 'CC BY-SA 4.0',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    means: 'as CC BY, and changed versions must be shared under the same licence',
  },
};

/** The notice, as sentences. */
export function licenceNotice(project: Project, year = new Date().getFullYear()): string[] {
  const { code, art } = project.share.licence;
  const holder = project.share.author.trim() || 'the designer';
  const lines = [`Copyright ${year} ${holder}.`];
  if (code === 'none' && art === 'none') {
    lines.push('All rights reserved.');
  } else if (code === art) {
    lines.push(`The game, its program and its pictures, music and words, is under ${LICENCE_INFO[code].name}.`);
  } else {
    lines.push(code === 'none' ? 'The program: all rights reserved.' : `The program (the cartridge and its batari Basic) is under the ${LICENCE_INFO[code].name}.`);
    lines.push(art === 'none' ? 'The pictures, music and words: all rights reserved.' : `The pictures, music and words are under ${LICENCE_INFO[art].name}.`);
  }
  if (project.share.sources.some((s) => s.kind === 'cartridge')) {
    lines.push('Parts copied from other cartridges, listed in the credits, belong to their owners and are not covered by this.');
  }
  return lines;
}
