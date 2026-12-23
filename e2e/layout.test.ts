import { checkLayout, dark, en, size, zh } from './layout';

checkLayout([
  ['usual phone, English, light', { ...size(390, 844), ...en }],
  ['usual phone, 中文, dark', { ...size(390, 844), ...zh, ...dark }],
  ['narrow phone, English, dark', { ...size(360, 740), ...en, ...dark }],
  ['narrow phone, 中文, light', { ...size(360, 740), ...zh }],
]);
