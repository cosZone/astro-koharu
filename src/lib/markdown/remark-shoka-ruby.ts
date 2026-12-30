/** Keep Ruby as structured content until rehype can resolve surrounding attributes. */
import type { Element, ElementContent } from 'hast';
import type { PhrasingContent, Root, RootContent } from 'mdast';
import { visit } from 'unist-util-visit';
import { SHOKA_RUBY_PATTERN } from './shoka-ruby-pattern';

declare module 'mdast' {
  interface PhrasingContentMap {
    shokaRuby: {
      type: 'shokaRuby';
      data: { hName: string; hChildren: ElementContent[]; hProperties?: Element['properties'] };
    };
  }
}

const RUBY_REGEX = new RegExp(SHOKA_RUBY_PATTERN.source, 'g');

function readingNode(tagName: 'rp' | 'rt', value: string): Element {
  return { type: 'element', tagName, properties: {}, children: [{ type: 'text', value }] };
}

/** Use text children for both sides so serializers escape user input exactly once. */
function rubyNode(base: string, annotation: string): PhrasingContent {
  const hChildren: ElementContent[] = [{ type: 'text', value: base }];
  if (annotation === '*') {
    return {
      type: 'shokaRuby',
      data: {
        hName: 'span',
        hProperties: { style: 'text-emphasis:filled circle;-webkit-text-emphasis:filled circle' },
        hChildren,
      },
    };
  }
  hChildren.push(readingNode('rp', '('), readingNode('rt', annotation.replace(/^=/, '')), readingNode('rp', ')'));
  return { type: 'shokaRuby', data: { hName: 'ruby', hChildren } };
}

/** A definition like [漢]: /url turns [漢] into a shortcut link before remark
 * runs. Rejoin only plain shortcuts with class suffixes inside a complete Ruby.
 * Explicit links and matching references elsewhere retain their original nodes.
 */
function restoreRubyShortcuts(children: (RootContent | PhrasingContent)[], index: number, value: string) {
  if (!value.includes('{')) return;
  let candidate = value;
  for (let i = index + 1; i < children.length; i += 2) {
    const link = children[i];
    const next = children[i + 1];
    if (link.type !== 'linkReference' || link.referenceType !== 'shortcut' || link.children.length !== 1) return;
    const label = link.children[0];
    if (label.type !== 'text' || next?.type !== 'text' || !next.value.startsWith('{.')) return;
    candidate += `[${label.value}]${next.value}`;
    // A class's closing brace alone cannot end the surrounding expression.
    if (!next.value.replace(/\{\.[^{}]*\}/g, '').includes('}')) continue;
    for (const match of candidate.matchAll(RUBY_REGEX)) {
      if (match.index >= value.length) break;
      if (match.index + match[0].length > candidate.length - next.value.length) {
        children.splice(index + 1, i + 1 - index);
        return candidate;
      }
    }
    return;
  }
}

export function remarkShokaRuby({ enableAttrs = true } = {}) {
  return (tree: Root) => {
    visit(tree, 'text', (node, index, parent) => {
      if (index === undefined || !parent) return;
      if (enableAttrs && parent.children[index + 1]?.type === 'linkReference') {
        node.value = restoreRubyShortcuts(parent.children, index, node.value) ?? node.value;
      }
      if (!node.value.includes('^')) return;
      const parts: PhrasingContent[] = [];
      let offset = 0;
      for (const match of node.value.matchAll(RUBY_REGEX)) {
        if (!enableAttrs && match[0].includes(']{.')) continue;
        if (match.index > offset) parts.push({ type: 'text', value: node.value.slice(offset, match.index) });
        parts.push(rubyNode(match[1], match[2]));
        offset = match.index + match[0].length;
      }
      if (!parts.length) return;
      if (offset < node.value.length) parts.push({ type: 'text', value: node.value.slice(offset) });
      parent.children.splice(index, 1, ...parts);
      return index + parts.length;
    });
  };
}
