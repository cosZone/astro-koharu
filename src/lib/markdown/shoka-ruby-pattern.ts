// Only class suffixes may introduce nested braces. Match the same boundaries
// during superscript protection and Ruby parsing, without enumerating colors.
const classSuffix = /(?<=\])\{\.[\w-]+(?:[ \t]+\.[\w-]+)*\}/;
export const SHOKA_RUBY_PATTERN = new RegExp(
  String.raw`\{([^{}^.](?:[^{}^]|${classSuffix.source})*)\^((?:[^{}]|${classSuffix.source})+)\}`,
);
