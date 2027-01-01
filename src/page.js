// What the page loads: the whole world, with the sky packed inside so it also opens straight from a folder.
import { supported, mount as begin } from './main.js';
import clouds from '../assets/clouds.webp';
export { supported };
export { music, playerFor } from './music.js';
export const mount = (o) => begin({ clouds, ...o });
