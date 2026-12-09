import { toPaise } from '../../lib/format.mjs';

export function parseOptions(text) {
  const options = text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const parts = line.split('|');
    if (parts.length !== 2 || !parts[0].trim()) throw new Error('Use one option per line: Name | Price difference.');
    return { name: parts[0].trim(), deltaPaise: toPaise(parts[1]) };
  });
  if (new Set(options.map(({ name }) => name.toLowerCase())).size !== options.length) throw new Error('Option names must be unique.');
  return options;
}

export const optionsText = (options = []) => options.map(({ name, deltaPaise }) => `${name} | ${deltaPaise / 100}`).join('\n');
