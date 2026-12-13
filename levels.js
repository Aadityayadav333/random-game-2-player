// Edit this file to change the story or add levels. Positions are tiles (map is 24 x 16).
const grid = (x0, y0, nx, ny, dx, dy, w, h) => [...Array(nx * ny)].map((_, n) => [x0 + (n % nx) * dx, y0 + (n / nx | 0) * dy, w, h]);

module.exports = [
  { name: '1. One Last Job', env: 'day', ride: 'car', blocks: grid(2, 2, 4, 3, 6, 5, 3, 3),
    story: 'Arjun and Kabir owe the Viper gang a fortune. One last job in Harbor City: grab the cash, grab the parts, then meet at the garage.',
    icons: ['💵', '🔧'], items: [[[7, 0], [19, 5], [0, 10]], [[23, 0], [13, 10], [6, 15]]],
    solo: ['collect your cash 💵', 'collect your car parts 🔧'],
    foe: 'cop', max: 2, every: 6, goal: { type: 'hold', at: [22, 15], t: 1 }, team: 'Both get in the car and drive to the garage' },

  { name: '2. Night Riders', env: 'night', ride: 'bike', blocks: [...grid(2, 3, 3, 4, 8, 3, 5, 1)],
    story: 'The Vipers took the money and ran to the docks. Ride your bikes through the dark, find the gate keys and reach their ship.',
    icons: ['🔑', '💡'], items: [[[1, 1], [16, 5], [8, 14]], [[22, 1], [7, 8], [15, 14]]],
    solo: ['find your gate keys 🔑', 'find your lamp fuses 💡'],
    foe: 'cop', max: 3, every: 5, goal: { type: 'hold', at: [22, 14], t: 4 }, team: 'Both hold the ship ramp' },

  { name: '3. Warehouse Brawl', env: 'warehouse', ride: 'foot', blocks: grid(3, 2, 4, 3, 5, 5, 2, 2),
    story: 'Inside the ship warehouse you learn the truth: the Vipers are smuggling a strange green chemical. They have seen you.',
    icons: ['📄', '📷'], items: [[[1, 1], [11, 14]], [[22, 1], [12, 1]]],
    solo: ['grab the documents 📄', 'photograph the crates 📷'],
    foe: 'thug', max: 5, every: 2, goal: { type: 'clear', t: 14 }, team: 'Fight together! Defeat the Vipers (SPACE)' },

  { name: '4. Frozen Pass', env: 'winter', ride: 'car', blocks: grid(3, 2, 5, 4, 4, 4, 1, 1),
    story: 'The chemical went to a lab in the mountains. The roads are frozen and the wolves are hungry. Careful, the car slides!',
    icons: ['⛽', '🔋'], items: [[[1, 1], [9, 8]], [[22, 1], [14, 12]]],
    solo: ['find fuel ⛽', 'find a battery 🔋'],
    foe: 'wolf', max: 4, every: 4, goal: { type: 'hold', at: [21, 13], t: 1 }, team: 'Both get in the car and drive to the lab' },

  { name: '5. Outbreak', env: 'zombie', ride: 'foot', blocks: grid(2, 3, 6, 3, 4, 5, 2, 1),
    story: 'Too late. The chemical leaked and the town has turned into zombies. Gather the antidote and survive until it is ready.',
    icons: ['🧪', '💉'], items: [[[1, 1], [11, 9], [1, 14]], [[22, 1], [12, 5], [22, 14]]],
    solo: ['collect the samples 🧪', 'collect the syringes 💉'],
    foe: 'zombie', max: 10, every: 1.3, goal: { type: 'survive', t: 40 }, team: 'Survive together while the antidote brews' },

  { name: '6. The Viper King', env: 'roof', ride: 'foot', blocks: grid(5, 4, 2, 2, 12, 6, 2, 2),
    story: 'The Viper boss drank the chemical and became a monster. Cut the power to both doors, then finish him on the rooftop.',
    icons: ['⚡', '⚡'], items: [[[1, 8]], [[22, 8]]],
    solo: ['switch off the left power ⚡', 'switch off the right power ⚡'],
    foe: 'zombie', max: 3, every: 4, goal: { type: 'boss' }, team: 'Defeat the Viper King together (SPACE)' }
];
