const { connectMongo } = require('../src/config/mongo');
const Table = require('../src/models/table.model');
const MenuItem = require('../src/models/menu-item.model');
const { createAdmin } = require('./create-admin');

const menu = [
  { name: 'Paneer Tikka', category: 'Starters', description: 'Chargrilled paneer, peppers and mint chutney.', pricePaise: 21900, variants: [{ name: 'Large', deltaPaise: 8000 }], allergens: ['Dairy'] },
  { name: 'Vegetable Biryani', category: 'Mains', description: 'Basmati rice with spiced vegetables.', pricePaise: 18900, modifiers: [{ name: 'Extra raita', deltaPaise: 3000 }] },
  { name: 'Dal Tadka', category: 'Mains', description: 'Yellow lentils with toasted cumin.', pricePaise: 15900, available: false },
  { name: 'Fresh Lime Soda', category: 'Drinks', description: 'Fresh lime and chilled soda.', pricePaise: 7900 },
];
async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data cannot be seeded in production.');
  const token = process.env.DEMO_TABLE_TOKEN || 'demo-table-1';
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(token)) throw new Error('Invalid DEMO_TABLE_TOKEN.');
  const db = await connectMongo(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/restaurant_qr_ordering');
  try {
    await createAdmin();
    await Promise.all([Table.init(), MenuItem.init()]);
    await Table.updateOne({ token }, { $setOnInsert: { name: 'Demo Table 1', active: true, capacity: 4 } }, { upsert: true, runValidators: true });
    for (const item of menu) {
      await MenuItem.updateOne({ name: item.name, category: item.category }, {
        $setOnInsert: { ...item, available: item.available ?? true },
      }, { upsert: true, runValidators: true });
    }
    console.log(`Demo data ready. Open http://localhost:5173/?table=${token}.`);
  } finally { await db.close(); }
}
seed().catch((error) => { console.error(error.message); process.exitCode = 1; });
