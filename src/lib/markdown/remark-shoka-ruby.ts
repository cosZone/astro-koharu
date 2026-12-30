/**
 * Render {base^reading}, {base^=whole word} and {base^*} emphasis dots.
 * Resolve colors before Ruby splits the surrounding text into separate nodes.
 */
import type { PhrasingContent, Root } from 'mdast';
import { visit } from 'unist-util-visit';
import { escapeHtml } from './shoka-renderers';
import { RUBY_COLOR, SHOKA_RUBY_PATTERN } from './shoka-ruby-pattern';

const RUBY_REGEX = new RegExp(SHOKA_RUBY_PATTERN.source, 'g');
const INLINE_COLOR = new RegExp(String.raw`\[([^\[\]{}]*)\]${RUBY_COLOR.source}`, 'g');
// Require at least one Ruby expression. Ordinary [text]{.color} belongs to rehypeShokaAttrs.
const PHRASE = String.raw`\[[^\[\]{}]*(?:${SHOKA_RUBY_PATTERN.source}[^\[\]{}]*)+\]${RUBY_COLOR.source}`;
const COLORED_RUBY = new RegExp(`${PHRASE}|${SHOKA_RUBY_PATTERN.source}`, 'g');

function renderText(text: string): string {
  return escapeHtml(text).replace(INLINE_COLOR, '<span class="$2">$1</span>');
}

function renderRuby(source: string): string {
  const separator = source.indexOf('^');
  const base = renderText(source.slice(1, separator));
  const annotation = source.slice(separator + 1, -1);
  if (annotation === '*') {
    return `<span style="text-emphasis:filled circle;-webkit-text-emphasis:filled circle">${base}</span>`;
  }
  const reading = renderText(annotation.replace(/^=/, ''));
  return `<ruby>${base}<rp>(</rp><rt>${reading}</rt><rp>)</rp></ruby>`;
}

function renderPhrase(source: string): string {
  const end = source.lastIndexOf(']');
  const color = source.slice(end + 3, -1);
  const body = source.slice(1, end);
  const parts: string[] = [];
  let offset = 0;
  for (const match of body.matchAll(RUBY_REGEX)) {
    parts.push(escapeHtml(body.slice(offset, match.index)), renderRuby(match[0]));
    offset = match.index + match[0].length;
  }
  parts.push(escapeHtml(body.slice(offset)));
  return `<span class="${color}">${parts.join('')}</span>`;
}

export function remarkShokaRuby({ enableAttrs = true } = {}) {
  return (tree: Root) => {
    visit(tree, 'text', (node, index, parent) => {
      if (index === undefined || !parent) return;
      const text = node.value;
      if (!text.includes('^')) return;
      const parts: PhrasingContent[] = [];
      let offset = 0;
      for (const match of text.matchAll(enableAttrs ? COLORED_RUBY : RUBY_REGEX)) {
        const source = match[0];
        if (!enableAttrs && source.includes(']{.')) continue;
        if (match.index > offset) parts.push({ type: 'text', value: text.slice(offset, match.index) });
        parts.push({ type: 'html', value: source.startsWith('[') ? renderPhrase(source) : renderRuby(source) });
        offset = match.index + source.length;
      }
      if (!parts.length) return;
      if (offset < text.length) parts.push({ type: 'text', value: text.slice(offset) });
      parent.children.splice(index, 1, ...parts);
      return index + parts.length;
    });
  };
}
