// Settings. No login and no Drive: everything stays in IndexedDB on this device.
export const DB = 'kolong-sasang';

// people by key 'p1' | 'p2' | 'p3': {name, answers: {questionId: optionIndex}, done}. One record set.
export const COLLECTIONS = [{ name: 'people', re: /^people$/, fileOf: () => 'people' }];

const SPRITES = ['front', 'main', 'main-hearts', 'love', 'curious', 'tired', 'lying', 'default', 'surprised'];
export const SP = Object.fromEntries(SPRITES.map(n => [n, `sprites/${n}.webp`]));
