import { toPaise } from '../../lib/format.mjs';

export function parseOptions(text) {
  const options = text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const parts = line.split('|');
    if (parts.length !== 2 || !parts[0].trim()) throw new Error('Use one option per line: Name | Price difference.');
    const name = parts[0].trim();
    if (name.length > 80) throw new Error('Option names must be at most 80 characters.');
    return { name, deltaPaise: toPaise(parts[1]) };
  });
  if (options.length > 20) throw new Error('Enter at most 20 options.');
  if (new Set(options.map(({ name }) => name.toLowerCase())).size !== options.length) throw new Error('Option names must be unique.');
  return options;
}

export const optionsText = (options = []) => options.map(({ name, deltaPaise }) => `${name} | ${deltaPaise / 100}`).join('\n');


export function parseLabels(text, field = 'Labels') {
  const labels = text.split(',').map(value => value.trim()).filter(Boolean);
  if (labels.length > 12) throw new Error(`${field} must contain at most 12 labels.`);
  if (labels.some(label => label.length > 40)) throw new Error(`${field} labels must be at most 40 characters.`);
  if (new Set(labels.map(label => label.toLowerCase())).size !== labels.length) throw new Error(`${field} labels must be unique.`);
  return labels;
}

export function parsePrepMinutes(text) {
  if (text === '') return null;
  const minutes = Number(text);
  if (!/^\d+$/.test(text) || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
    throw new Error('Preparation time must be a whole number between 1 and 180 minutes.');
  }
  return minutes;
}
