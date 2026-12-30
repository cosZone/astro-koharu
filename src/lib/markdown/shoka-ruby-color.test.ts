import assert from 'node:assert/strict';
import test from 'node:test';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import { rehypeShokaAttrs } from './rehype-shoka-attrs';
import { remarkShokaPreprocess } from './remark-shoka-preprocess';
import { remarkShokaRuby } from './remark-shoka-ruby';

async function render(source: string, enableAttrs = true) {
  const processor = await createMarkdownProcessor({
    syntaxHighlight: false,
    smartypants: false,
    remarkPlugins: [remarkShokaPreprocess, remarkMath, [remarkShokaRuby, { enableAttrs }]],
    rehypePlugins: enableAttrs ? [rehypeShokaAttrs] : [],
  });
  return (await processor.render(source)).code;
}

const pink = (text: string) => `<span class="pink">${text}</span>`;
const ruby = (base: string, reading: string) => `<ruby>${base}<rp>(</rp><rt>${reading}</rt><rp>)</rp></ruby>`;

test('colors apply to the whole ruby, either side or individual characters', async () => {
  const cases = [
    ['{[漢字]{.pink}^かんじ}', ruby(pink('漢字'), 'かんじ')],
    ['{漢字^[かんじ]{.pink}}', ruby('漢字', pink('かんじ'))],
    ['[{漢字^かんじ}]{.pink}', pink(ruby('漢字', 'かんじ'))],
    ['{[漢字]{.pink}^[かんじ]{.pink}}', ruby(pink('漢字'), pink('かんじ'))],
    ['{漢字^[か]{.pink}んじ}', ruby('漢字', `${pink('か')}んじ`)],
    ['{[漢]{.pink}字^かんじ}', ruby(`${pink('漢')}字`, 'かんじ')],
    ['[{漢^かん}{字^じ}]{.pink}', pink(ruby('漢', 'かん') + ruby('字', 'じ'))],
    ['[{[漢]{.blue}^=[か]{.pink}ん}]{.pink}', pink(ruby('<span class="blue">漢</span>', `${pink('か')}ん`))],
  ];
  for (const [source, expected] of cases) assert.equal(await render(source), `<p>${expected}</p>`, source);
});

test('colored ruby preserves surrounding syntax and list item scope', async () => {
  const html = await render('x^2^{[漢]{.pink}^かん}{字^[じ]{.pink}}H~2~O [色]{.blue}');
  assert.equal(
    html,
    `<p>x<sup>2</sup>${ruby(pink('漢'), 'かん')}${ruby('字', pink('じ'))}H<sub>2</sub>O <span class="blue">色</span></p>`,
  );
  assert.equal(await render('- 前[{漢字^かんじ}]{.pink}'), `<ul>\n<li>前${pink(ruby('漢字', 'かんじ'))}</li>\n</ul>`);
});

test('colored ruby escapes text and respects disabled attributes', async () => {
  assert.equal(await render('{[&lt;img&gt;]{.pink}^A&amp;B}'), `<p>${ruby(pink('&#x3C;img>'), 'A&#x26;B')}</p>`);
  assert.equal(await render('[{漢字^かんじ}]{.pink}', false), `<p>[${ruby('漢字', 'かんじ')}]{.pink}</p>`);
  assert.equal(await render('{漢字^[か]{.pink}んじ}', false), '<p>{漢字^[か]{.pink}んじ}</p>');
});

test('code and math preserve literal colored ruby syntax', async () => {
  const source = '{[漢]{.pink}^かん}';
  assert.equal(await render(`\`${source}\``), `<p><code>${source}</code></p>`);
  assert.equal(await render(`~~~md\n${source}\n~~~`), `<pre><code class="language-md">${source}\n</code></pre>`);
  assert.equal(await render(`$${source}$`), `<p><code class="language-math math-inline">${source}</code></p>`);
});
