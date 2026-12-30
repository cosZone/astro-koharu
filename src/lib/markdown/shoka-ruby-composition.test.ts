import assert from 'node:assert/strict';
import test from 'node:test';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { renderEditorMarkdown } from '../../features/editor/render';
import { rehypeShokaAttrs } from './rehype-shoka-attrs';
import { remarkIns, remarkMark } from './remark-shoka-effects';
import { remarkShokaPreprocess } from './remark-shoka-preprocess';
import { remarkShokaRuby } from './remark-shoka-ruby';
import { remarkShokaSpoiler } from './remark-shoka-spoiler';

const processor = createMarkdownProcessor({
  syntaxHighlight: false,
  smartypants: false,
  remarkPlugins: [remarkShokaPreprocess, remarkShokaSpoiler, remarkShokaRuby, remarkIns, remarkMark],
  rehypePlugins: [rehypeShokaAttrs],
});

async function checkBoth(source: string, expected: string) {
  assert.equal((await (await processor).render(source)).code, expected, `article: ${source}`);
  assert.equal((await renderEditorMarkdown(source)).html, expected, `editor: ${source}`);
}

const ruby = '<ruby>漢字<rp>(</rp><rt>かんじ</rt><rp>)</rp></ruby>';
const pink = (value: string) => `<span class="pink">${value}</span>`;

test('color spans preserve adjacent Shoka effects and Markdown nodes', async () => {
  for (const [source, inner] of [
    ['++下划线++', '<ins>下划线</ins>'],
    ['==高亮==', '<mark>高亮</mark>'],
    ['**强调**', '<strong>强调</strong>'],
    ['[字]{.blue}', '<span class="blue">字</span>'],
    ['`[代码]{.red}`', '<code>[代码]{.red}</code>'],
  ]) {
    await checkBoth(`[前${source}{漢字^かんじ}後]{.pink}`, `<p>${pink(`前${inner}${ruby}後`)}</p>`);
  }
});

test('spoiler and blur keep colored ruby inside their own boundaries', async () => {
  await checkBoth('!![{漢字^かんじ}]{.pink}!!', `<p><spoiler-span>${pink(ruby)}</spoiler-span></p>`);
  await checkBoth('!![{漢字^かんじ}]{.pink}!!{.blur}', `<p><span class="spoiler blur">${pink(ruby)}</span></p>`);
});

test('trailing classes target the ruby while list markers still target the item', async () => {
  const colored = ruby.replace('<ruby>', '<ruby class="pink">');
  await checkBoth('{漢字^かんじ}{.pink}', `<p>${colored}</p>`);
  await checkBoth('- {漢字^かんじ}{.pink}', `<ul>\n<li>${colored}</li>\n</ul>`);
  await checkBoth('- [{漢字^かんじ}]{.pink}{.quiz}', `<ul>\n<li class="quiz">${pink(ruby)}</li>\n</ul>`);
  await checkBoth('- {漢字^かんじ}{.correct}', `<ul>\n<li class="correct">${ruby}</li>\n</ul>`);
});

test('class spans preserve nested colors and never absorb adjacent siblings', async () => {
  await checkBoth(
    '[A[{漢字^かんじ}]{.blue}B]{.pink} [C]{.red}',
    `<p>${pink(`A<span class="blue">${ruby}</span>B`)} <span class="red">C</span></p>`,
  );
  await checkBoth('[{漢字^かんじ}]{.custom .blue}', `<p><span class="custom blue">${ruby}</span></p>`);
  await checkBoth('[未闭合{漢字^かんじ} [C]{.red}', `<p>[未闭合${ruby} <span class="red">C</span></p>`);
});

test('unrelated attributes, emphasis dots and adjacent spoilers retain their markup', async () => {
  await checkBoth(
    '[{漢字^かんじ}]{.pink} [文]{#target .blue}',
    `<p>${pink(ruby)} <span id="target" class="blue">文</span></p>`,
  );
  await checkBoth('!!秘密!!{漢字^かんじ}', `<p><spoiler-span>秘密</spoiler-span>${ruby}</p>`);
  await checkBoth(
    '[{重点^*}]{.pink}',
    `<p>${pink('<span style="text-emphasis:filled circle;-webkit-text-emphasis:filled circle">重点</span>')}</p>`,
  );
});

test('shortcut definitions do not steal colored characters from ruby', async () => {
  const source = '{[漢]{.pink}字^[か]{.blue}んじ} [漢] [か](https://example.org)\n\n[漢]: /kan\n[か]: /ka';
  for (const html of [(await (await processor).render(source)).code, (await renderEditorMarkdown(source)).html]) {
    assert.match(html, /<ruby><span class="pink">漢<\/span>字<rp>\(<\/rp><rt><span class="blue">か<\/span>んじ<\/rt>/);
    assert.match(html, /<a href="\/kan"[^>]*>漢<\/a> <a href="https:\/\/example.org"[^>]*>か<\/a>/);
  }
});

test('outer styles reach wrapped ruby without consuming nearby attributes or spoilers', async () => {
  await checkBoth('[**{漢字^かんじ}**]{.pink}', `<p>${pink(`<strong>${ruby}</strong>`)}</p>`);
  await checkBoth('- {漢字^かんじ} [A]{.blue}', `<ul>\n<li>${ruby} <span class="blue">A</span></li>\n</ul>`);
  await checkBoth(
    '!!秘密!!{[漢]{.pink}字^かんじ}',
    `<p><spoiler-span>秘密</spoiler-span>${ruby.replace('漢', pink('漢'))}</p>`,
  );
});
