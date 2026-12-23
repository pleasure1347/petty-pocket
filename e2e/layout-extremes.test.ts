import { checkLayout, dark, en, size, zh } from './layout';

const LARGEST = 3;
checkLayout([
  ['narrow phone, English, largest text', { ...size(360, 740), ...en, text: LARGEST }],
  ['usual phone, 中文, largest text, dark', { ...size(390, 844), ...zh, ...dark, text: LARGEST }],
  ['short phone, English, light', { ...size(375, 667), ...en }],
  ['PC, English, light', { ...size(1280, 800), ...en, isMobile: false }],
]);
