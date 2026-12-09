const mongoose = require('mongoose');

async function connectMongo(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 20 });
  return mongoose.connection;
}

module.exports = { connectMongo };
