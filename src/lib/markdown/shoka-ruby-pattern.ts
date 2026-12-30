// Only theme colors may introduce nested braces inside Ruby. Keep the alternatives
// disjoint from ordinary text so malformed input cannot backtrack across a phrase.
export const RUBY_COLOR = /\{\.(red|pink|orange|yellow|green|aqua|blue|purple|grey|rainbow)\}/;
const colorSuffix = String.raw`(?<=\])${RUBY_COLOR.source}`;

// Shared by superscript protection and rendering. Exclude {.class} as a base.
export const SHOKA_RUBY_PATTERN = new RegExp(String.raw`\{[^{}^.](?:[^{}^]|${colorSuffix})*\^(?:[^{}]|${colorSuffix})+\}`);
