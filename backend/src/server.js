const express = require('express');

const app = express();
const PORT = process.env.PORT || 4000;

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'restaurant-backend' });
});

app.get('/', (req, res) => {
  res.json({ message: 'Restaurant QR Ordering API' });
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
