/**
 * Rehype plugin for Shoka-style attribute syntax
 *
 * Handles three patterns:
 * 1. Inline: [text]{.class1 .class2 #id} → <span class="class1 class2" id="id">text</span>
 * 2. Block-level: A paragraph containing only {.class} → applies to previous sibling element
 * 3. List item: trailing {.class} on li text → applies to the <li>
 */
import type { Element, ElementContent, Root, Text } from 'hast';
import { SKIP, visit } from 'unist-util-visit';

/** Parse {.class1 .class2 #id key=value} into properties */
function parseAttrs(attrStr: string): Record<string, string> {
  const props: Record<string, string> = {};
  const classes: string[] = [];

  // Match .class, #id, key=value, key="value"
  const tokenRegex = /\.([a-zA-Z0-9_-]+)|#([a-zA-Z0-9_-]+)|([a-zA-Z0-9_-]+)=(?:"([^"]*)"|(\S+))/g;
  for (let match = tokenRegex.exec(attrStr); match !== null; match = tokenRegex.exec(attrStr)) {
    if (match[1]) classes.push(match[1]);
    else if (match[2]) props.id = match[2];
    else if (match[3]) {
      // Block event handler attributes (onclick, onerror, etc.) for security
      if (match[3].toLowerCase().startsWith('on')) continue;
      props[match[3]] = match[4] ?? match[5] ?? '';
    }
  }

  if (classes.length > 0) props.class = classes.join(' ');
  return props;
}

/** Apply parsed attributes to an element */
function applyAttrs(element: Element, attrs: Record<string, string>) {
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') {
      const existing = element.properties?.class;
      const existingStr = Array.isArray(existing) ? existing.join(' ') : (existing ?? '');
      element.properties = element.properties || {};
      element.properties.class = existingStr ? `${existingStr} ${value}` : value;
    } else {
      element.properties = element.properties || {};
      element.properties[key] = value;
    }
  }
}

/** Check if a text node contains inline attr syntax [text]{.class} */
const INLINE_ATTR_REGEX = /\[([^\]]*)\]\{([^}]+)\}/g;

/** Check if text is a block-level attr-only pattern {.class} */
const BLOCK_ATTR_REGEX = /^\{([^}]+)\}$/;

/** Follow inline wrappers only, never search into neighboring blocks or code. */
function containsRuby(child: ElementContent): boolean {
  if (child.type !== 'element') return false;
  if (child.tagName === 'ruby') return true;
  if (child.tagName === 'span' && String(child.properties.style).startsWith('text-emphasis:')) return true;
  return ['strong', 'em', 'del', 'a', 'span', 'spoiler-span'].includes(child.tagName) && child.children.some(containsRuby);
}

function attributeSpan(children: ElementContent[], attrs: string): Element {
  const span: Element = { type: 'element', tagName: 'span', properties: {}, children };
  applyAttrs(span, parseAttrs(attrs));
  return span;
}

/** Pair class delimiters across inline siblings without serializing their contents.
 * Only parents containing Ruby need this pass. The stack indexes the output,
 * so unmatched brackets remain literal and adjacent spans stay independent.
 */
function wrapRubySpans(parent: Element) {
  const children = parent.children;
  if (!children.some((child) => child.type === 'text' && child.value.includes(']{'))) return;
  if (!children.some(containsRuby)) return;
  const result: ElementContent[] = [];
  const openings: number[] = [];
  // Consume complete inline attributes before list handling can mistake them for item markers.
  const tokens = /\[([^[\]]*)\]\{([^{}]+)\}|\[|\](?:\{(\.[\w-]+(?:[ \t]+\.[\w-]+)*)\})?/g;
  for (const child of children) {
    if (child.type !== 'text') {
      result.push(child);
      continue;
    }
    let offset = 0;
    for (const match of child.value.matchAll(tokens)) {
      if (match.index > offset) result.push({ type: 'text', value: child.value.slice(offset, match.index) });
      offset = match.index + match[0].length;
      if (match[2]) {
        result.push(attributeSpan([{ type: 'text', value: match[1] }], match[2]));
        continue;
      }
      if (match[0] === '[') {
        // Do not create arbitrarily deep trees from unmatched delimiters.
        if (openings.length >= 32) return;
        openings.push(result.length);
        result.push({ type: 'text', value: '[' });
        continue;
      }
      const start = openings.pop();
      if (start === undefined || !match[3]) {
        result.push({ type: 'text', value: match[0] });
        continue;
      }
      result[start] = attributeSpan(result.splice(start + 1), match[3]);
    }
    if (offset < child.value.length) result.push({ type: 'text', value: child.value.slice(offset) });
  }
  parent.children = result;
}

export function rehypeShokaAttrs() {
  return (tree: Root) => {
    // Pass 1: Handle block-level {.class} paragraphs → apply to previous sibling
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName !== 'p' || index === undefined || !parent) return;

      // Check if paragraph has only text content matching {.class}
      if (node.children.length !== 1 || node.children[0].type !== 'text') return;
      const text = node.children[0].value.trim();
      const blockMatch = BLOCK_ATTR_REGEX.exec(text);
      if (!blockMatch) return;

      const attrs = parseAttrs(blockMatch[1]);

      // Find previous sibling element
      for (let i = index - 1; i >= 0; i--) {
        const sibling = parent.children[i];
        if (sibling.type === 'element') {
          applyAttrs(sibling, attrs);
          // Remove this paragraph — return index so visitor continues from same position
          parent.children.splice(index, 1);
          return index;
        }
        // Skip text nodes that are just whitespace
        if (sibling.type === 'text' && sibling.value.trim() === '') continue;
        break;
      }
    });

    // Pass 2: Handle list item trailing {.class} AND trailing {.class} after element siblings
    // Combined into a single visit to avoid duplicate AST traversals.
    const TRAILING_ATTR_REGEX = /^\{([^}]+)\}/;

    visit(tree, 'element', (node: Element) => {
      if (node.tagName === 'code' || node.tagName === 'pre') return SKIP;
      wrapRubySpans(node);

      // --- Part A: List item trailing {.class} ---
      // Scans all children of <li> for trailing {.class} patterns — handles:
      //   - Direct text child (simple li)
      //   - Text inside <p> child (loose list / nested list case)
      //   - Non-last text children (li with sub-list where text precedes <ul>)
      if (node.tagName === 'li') {
        let liHandled = false;
        for (const [index, child] of node.children.entries()) {
          let textNode: Text | undefined;

          if (child.type === 'text') {
            const previous = node.children[index - 1];
            if (previous?.type === 'element' && previous.tagName === 'ruby') {
              // Quiz markers belong to the list item even when it ends in Ruby.
              const suffix = child.value.match(/^\{(\.[\w-]+(?:[ \t]+\.[\w-]+)*)\}/);
              if (suffix && !/\.(?:quiz|correct)\b/.test(suffix[1])) {
                applyAttrs(previous, parseAttrs(suffix[1]));
                child.value = child.value.slice(suffix[0].length);
              }
            }
            textNode = child;
          } else if (child.type === 'element' && child.children.length > 0) {
            const last = child.children[child.children.length - 1];
            if (child.tagName !== 'code' && last?.type === 'text') textNode = last;
          }

          if (!textNode) continue;

          const match = textNode.value.match(/\{([^}]+)\}\s*$/);
          if (match) {
            const attrs = parseAttrs(match[1]);
            textNode.value = textNode.value.slice(0, match.index).trimEnd();
            applyAttrs(node, attrs);
            liHandled = true;
            break;
          }
        }
        if (liHandled) return;
      }

      // --- Part B: Trailing {.class} text after element siblings (non-li only) ---
      // Skip <li> elements — their trailing attrs are fully handled by Part A above.
      if (node.tagName === 'li') return;
      // e.g., <ins>text</ins>{.wavy} → apply .wavy to <ins>
      const { children } = node;
      for (let i = children.length - 1; i >= 0; i--) {
        const child = children[i];
        if (child.type !== 'text') continue;

        const match = TRAILING_ATTR_REGEX.exec(child.value);
        if (!match) continue;

        // Find the preceding element sibling (skip whitespace-only text nodes)
        let prevElement: Element | null = null;
        for (let j = i - 1; j >= 0; j--) {
          if (children[j].type === 'element') {
            prevElement = children[j] as Element;
            break;
          }
          if (children[j].type === 'text' && (children[j] as Text).value.trim() === '') continue;
          break;
        }

        if (!prevElement) continue;
        if (prevElement.tagName === 'ruby' && !/^\.[\w-]+(?:[ \t]+\.[\w-]+)*$/.test(match[1])) continue;

        applyAttrs(prevElement, parseAttrs(match[1]));

        const remaining = child.value.slice(match[0].length);
        if (remaining) {
          child.value = remaining;
        } else {
          children.splice(i, 1);
        }
      }
    });

    // Pass 3: Handle inline [text]{.class} in text nodes
    visit(tree, (node, index, parent) => {
      // Keep syntax examples and math literal, including highlighted code spans.
      if (node.type === 'element' && (node.tagName === 'code' || node.tagName === 'pre')) return SKIP;
      if (node.type !== 'text' || index === undefined || !parent) return;
      if (!('children' in parent)) return;

      const text = node.value;
      if (!text.includes(']{')) return;

      INLINE_ATTR_REGEX.lastIndex = 0;
      const parts: ElementContent[] = [];
      let lastIndex = 0;
      for (let match = INLINE_ATTR_REGEX.exec(text); match !== null; match = INLINE_ATTR_REGEX.exec(text)) {
        // Text before match
        if (match.index > lastIndex) {
          parts.push({ type: 'text', value: text.slice(lastIndex, match.index) });
        }

        parts.push(attributeSpan([{ type: 'text', value: match[1] }], match[2]));

        lastIndex = match.index + match[0].length;
      }

      if (parts.length === 0) return;

      // Remaining text
      if (lastIndex < text.length) {
        parts.push({ type: 'text', value: text.slice(lastIndex) });
      }

      // Replace original text node — skip past newly inserted parts
      (parent as Element).children.splice(index, 1, ...parts);
      return index + parts.length;
    });
  };
}
