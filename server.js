const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const connectDB = require('./utils/dbConnection.js');

// Load environment variables
dotenv.config();

// Connect to the database
connectDB();    

// Import routes
const userRoutes = require('./routes/userRoutes');
const exerciseRoutes = require('./routes/exerciseRoutes');
const workoutRoutes = require('./routes/workoutRoutes');
const mediaRoutes = require('./routes/mediaRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');

// Initialize express app
const app = express();
const PORT = process.env.PORT || 6060;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
// Static serving
app.use('/exercises', express.static(path.join(__dirname, 'public/exercises')));

// Use routes
app.use('/api/users', userRoutes);
app.use('/api/exercises', exerciseRoutes);
app.use('/api/workouts', workoutRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/favorites', favoriteRoutes);


// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

// Graceful Shutdown
const shutdown = () => {
  console.log('🛑 Shutting down server...');
  server.close(() => {
    console.log('🧹 HTTP server closed.');
    mongoose.connection.close(false, () => {
      console.log('🔌 MongoDB connection closed.');
      process.exit(0);
    });
  });
};

process.on('SIGINT', shutdown);   // Ctrl+C
process.on('SIGTERM', shutdown);  // System stop

// Export the app for testing
module.exports = app;
