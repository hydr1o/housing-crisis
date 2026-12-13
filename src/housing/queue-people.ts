import type { Figure } from './queue-figures'

/**
 * Thirteen people: 170,489 active seekers for 12,851 homes let in the Amsterdam region in 2024.
 * Their ages follow the seekers': 2 under 23, 3 from 23 to 28, 3 from 28 to 35, 2 from 35 to 45,
 * and one each from 45 to 55, 55 to 65 and over 65 (`age` indexes AGES). The first stands at the
 * door.
 */
export const QUEUE: (Figure & { age: number })[] = [
  { age: 3, h: 1.82, body: 'm', build: 1.05, hair: 'short', wear: 'jacket', carry: 'pockets', stance: 0.08 },
  { age: 1, h: 1.68, body: 'f', hair: 'long', wear: 'coat', carry: 'shoulderbag', stance: 0.05 },
  { age: 6, h: 1.7, body: 'm', build: 1.08, hat: 'brim', wear: 'coat', carry: 'cane', stoop: 0.06, stance: 0.04 },
  { age: 2, h: 1.79, body: 'm', hair: 'short', wear: 'trousers', carry: 'phone', stance: 0.09 },
  { age: 0, h: 1.84, body: 'm', build: 0.92, hat: 'cap', wear: 'trousers', carry: 'backpack', stance: 0.1 },
  { age: 4, h: 1.66, body: 'f', build: 1.1, hair: 'bob', wear: 'longcoat', carry: 'handbag', stance: 0.05 },
  { age: 1, h: 1.73, body: 'f', hair: 'pony', wear: 'trousers', carry: 'tote', stance: 0.07 },
  { age: 2, h: 1.86, body: 'm', hair: 'curly', wear: 'jacket', carry: 'suitcase', stance: 0.09 },
  { age: 5, h: 1.72, body: 'm', build: 1.12, hair: 'short', wear: 'coat', carry: 'pockets', stoop: 0.025, stance: 0.06 },
  { age: 0, h: 1.65, body: 'f', build: 0.92, hair: 'bun', wear: 'skirt', carry: 'backpack', stance: 0.04 },
  { age: 3, h: 1.7, body: 'f', hair: 'long', wear: 'dress', carry: 'tote', stance: 0.06 },
  { age: 1, h: 1.8, body: 'm', build: 0.95, hat: 'beanie', wear: 'jacket', carry: 'backpack', stance: 0.1 },
  { age: 2, h: 1.69, body: 'f', hair: 'bun', wear: 'coat', carry: 'phone', stance: 0.05 },
]

