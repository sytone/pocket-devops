import { describe, expect, it } from 'vitest';
import {
  displayMentions,
  findMentions,
  hasMentionCandidates,
  parseMentionAliases,
  resolveMentions,
  type MentionAlias,
} from './mentions';

const ID = '11111111-2222-3333-4444-55555555AAAA';
const OTHER = '99999999-8888-7777-6666-555555555555';
const aliases: MentionAlias[] = [{ alias: 'helper', id: ID }];
const tag = `@<${ID}>`;

describe('parseMentionAliases', () => {
  it('keeps only the current organization, normalizes ids and tolerates separators', () => {
    const raw = `contoso/helper=${ID.toLowerCase()}, fabrikam/helper=${OTHER}; contoso/@Reviewer=${OTHER}`;
    expect(parseMentionAliases(raw, 'Contoso')).toEqual([
      { alias: 'helper', id: ID },
      { alias: 'Reviewer', id: OTHER },
    ]);
    expect(parseMentionAliases(raw, 'fabrikam')).toEqual([{ alias: 'helper', id: OTHER }]);
    expect(parseMentionAliases(raw, 'northwind')).toEqual([]);
    expect(parseMentionAliases(undefined, 'contoso')).toEqual([]);
    expect(parseMentionAliases('  ', 'contoso')).toEqual([]);
  });

  it('rejects malformed or ambiguous entries by position, without echoing ids', () => {
    expect(() => parseMentionAliases(`contoso/helper=${ID}x`, 'contoso')).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(ID) }),
    );
    expect(() => parseMentionAliases(`helper=${ID}`, 'contoso')).toThrow(
      'entry 1 is not organization/alias=identity-guid',
    );
    expect(() => parseMentionAliases('contoso/helper=not-a-guid', 'contoso')).toThrow(/is not/);
    expect(() => parseMentionAliases(`contoso/9lives=${ID}`, 'contoso')).toThrow(/is not/);
    expect(() =>
      parseMentionAliases(`contoso/helper=${ID} contoso/HELPER=${OTHER}`, 'contoso'),
    ).toThrow('entry 2 defines an alias twice');
    // A malformed entry for another organization is still an error, not silently ignored.
    expect(() => parseMentionAliases('fabrikam/helper=x', 'contoso')).toThrow(/is not/);
  });
});

describe('resolveMentions', () => {
  const cases: [string, string][] = [
    ['@helper  please update the PR', `${tag}  please update the PR`],
    ['@HELPER, can you look?', `${tag}, can you look?`],
    ['Thanks @helper.', `Thanks ${tag}.`],
    ['(@helper) and **@helper**!', `(${tag}) and **${tag}**!`],
    ['> @helper quoted\n@helper:', `> ${tag} quoted\n${tag}:`],
  ];
  it.each(cases)('converts %j', (input, output) => {
    expect(resolveMentions(input, aliases)).toBe(output);
  });

  const untouched = [
    'mail me@helper.example or helper@helper.example',
    '@helpers and @helper_bot and @helper-x are other names',
    '@helper.example.com is a domain',
    'escaped \\@helper stays',
    'inline `@helper` code',
    '```\n@helper in a fence\n```',
    '~~~md\n@helper\n~~~',
    'see https://example.com/@helper and www.example.com/@helper',
    'a path a/@helper or key=@helper',
    `already native ${tag} and @<${OTHER}>`,
    '@someone-else is plain text',
  ];
  it.each(untouched)('leaves %j alone', (input) => {
    expect(resolveMentions(input, aliases)).toBe(input);
  });

  it('converts outside code but not inside it, and nothing without aliases', () => {
    expect(resolveMentions('`@helper` vs @helper', aliases)).toBe(`\`@helper\` vs ${tag}`);
    expect(resolveMentions('```\nx\n```\n@helper', aliases)).toBe(`\`\`\`\nx\n\`\`\`\n${tag}`);
    expect(resolveMentions('@helper', [])).toBe('@helper');
  });

  it('reports positions the composer can show', () => {
    expect(findMentions('hi @Helper', aliases)).toEqual([
      { start: 3, end: 10, alias: 'helper', id: ID },
    ]);
  });
});

describe('literal text that must never mention anyone', () => {
  it.each([
    ['a relative link destination', '[docs](@helper)'],
    ['an angle-bracket link destination', '[docs](<@helper>)'],
    ['a reference definition', '[docs]: @helper'],
    ['a fence inside a block quote', '> ```\n> @helper\n> ```'],
    ['a fence nested in a list quote', ' > > ~~~\n@helper\n~~~'],
    ['a single-backtick span containing a double-backtick run', '`a `` b @helper`'],
    ['a double-backtick span containing a single backtick', '``a ` @helper``'],
    ['a URL query', 'https://example.com/?to=@helper'],
    ['an autolink e-mail address', '<ops@helper.example>'],
  ])('%s', (_name, text) => {
    expect(resolveMentions(text, aliases)).toBe(text);
    expect(hasMentionCandidates(text)).toBe(false);
  });

  it('still mentions next to such text, and in link text', () => {
    expect(resolveMentions('see [@helper](https://example.com) and `x` @helper', aliases)).toBe(
      `see [${tag}](https://example.com) and \`x\` ${tag}`,
    );
    expect(hasMentionCandidates('ping @someone')).toBe(true);
  });

  it('stays linear on a maximum-length comment full of short code spans and links', () => {
    const unit = '`a` [b](c) <d:e> x://y @nobody ';
    const text = unit.repeat(Math.floor(149_990 / unit.length)) + '@helper';
    const started = performance.now();
    expect(findMentions(text, aliases)).toHaveLength(1);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe('displayMentions', () => {
  it('shows known native mentions by alias and leaves unknown ones and code alone', () => {
    expect(displayMentions(`${tag.toLowerCase()}  fix it`, aliases)).toBe('@helper  fix it');
    expect(displayMentions(`@<${OTHER}> and \`${tag}\``, aliases)).toBe(
      `@<${OTHER}> and \`${tag}\``,
    );
  });
});
