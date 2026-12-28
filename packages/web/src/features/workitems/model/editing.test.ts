import { describe, expect, it } from 'vitest';
import { isPlainEditable, isUnchangedText, simpleHtmlToText, textToFieldHtml } from './richtext';
import {
  COMMENT_MAX,
  EFFORT_MAX,
  PRIORITY_OPTIONS,
  TITLE_MAX,
  isAssignableName,
  parseAmount,
  validateAmount,
  validateComment,
  validateTitle,
} from './validation';
import { addTags, parseTagInput, removeTag, unusedSuggestions } from './tags';

describe('isPlainEditable', () => {
  it('allows empty and simple html, but not rich html', () => {
    expect(isPlainEditable(undefined)).toBe(true);
    expect(isPlainEditable('  ')).toBe(true);
    expect(isPlainEditable('<div>a</div><p>b<br></p>')).toBe(true);
    expect(isPlainEditable('<ul><li>a</li></ul>')).toBe(false);
    expect(isPlainEditable('<div><img src="x"></div>')).toBe(false);
  });
});

describe('simpleHtmlToText', () => {
  it('keeps line structure and decodes entities', () => {
    expect(simpleHtmlToText('<div>one<br>two</div><div>a &amp; b</div>')).toBe('one\ntwo\na & b');
  });

  it('handles empty input and trailing blocks', () => {
    expect(simpleHtmlToText(undefined)).toBe('');
    expect(simpleHtmlToText('<div>x</div><div></div>')).toBe('x');
  });
});

describe('textToFieldHtml / isUnchangedText', () => {
  it('clears blank text and escapes the rest', () => {
    expect(textToFieldHtml('   ')).toBe('');
    expect(textToFieldHtml('a < b\nc')).toBe('<div>a &lt; b<br>c</div>');
  });

  it('round-trips through the editor without reporting a change', () => {
    const html = textToFieldHtml('first\nsecond\n\nthird');
    expect(isUnchangedText(html, simpleHtmlToText(html))).toBe(true);
    expect(isUnchangedText(html, 'first\nsecond\n\nthird changed')).toBe(false);
  });
});

describe('validateTitle', () => {
  it('requires a title within the limit', () => {
    expect(validateTitle('  ')).toBe('Enter a title.');
    expect(validateTitle('ok')).toBeUndefined();
    expect(validateTitle('x'.repeat(TITLE_MAX))).toBeUndefined();
    expect(validateTitle('x'.repeat(TITLE_MAX + 1))).toContain('256');
  });
});

describe('validateComment', () => {
  it('only complains about too long comments', () => {
    expect(validateComment('')).toBeUndefined();
    expect(validateComment('x'.repeat(COMMENT_MAX))).toBeUndefined();
    expect(validateComment('x'.repeat(COMMENT_MAX + 1))).toContain('characters');
  });
});

describe('amounts', () => {
  it('parses dots and commas and rejects the rest', () => {
    expect(parseAmount('3')).toBe(3);
    expect(parseAmount(' 2,5 ')).toBe(2.5);
    expect(parseAmount('')).toBeNaN();
    expect(parseAmount('-1')).toBeNaN();
    expect(parseAmount('1e3')).toBeNaN();
  });

  it('explains invalid amounts', () => {
    expect(validateAmount('', 'Story points')).toBe('Enter story points, or 0.');
    expect(validateAmount('abc', 'Effort')).toBe('Effort must be a number like 3 or 2.5.');
    expect(validateAmount(String(EFFORT_MAX + 1), 'Effort')).toContain('at most');
    expect(validateAmount('0', 'Effort')).toBeUndefined();
    expect(validateAmount('2.5', 'Effort')).toBeUndefined();
  });
});

describe('isAssignableName', () => {
  it('accepts email-like names', () => {
    expect(isAssignableName(' a@contoso.example ')).toBe(true);
    expect(isAssignableName('not an email')).toBe(false);
    expect(isAssignableName('a@b')).toBe(false);
  });
});

describe('PRIORITY_OPTIONS', () => {
  it('has the four priorities valued by their number', () => {
    expect(PRIORITY_OPTIONS.map((option) => option.value)).toEqual(['1', '2', '3', '4']);
    expect(PRIORITY_OPTIONS[0]?.label).toBe('1 · Critical');
  });
});

describe('tag helpers', () => {
  it('splits typed text on semicolons and commas', () => {
    expect(parseTagInput(' a; b,c ;; A ')).toEqual(['a', 'b', 'c']);
  });

  it('adds typed tags without duplicates and removes case-insensitively', () => {
    expect(addTags(['One'], 'one; two')).toEqual(['One', 'two']);
    expect(removeTag(['One', 'two'], 'ONE')).toEqual(['two']);
  });

  it('offers unused suggestions up to the limit', () => {
    expect(unusedSuggestions(['a', 'B', 'c', 'd'], ['b'], 2)).toEqual(['a', 'c']);
    expect(unusedSuggestions(undefined, [])).toEqual([]);
  });
});
