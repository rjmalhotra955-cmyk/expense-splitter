const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');

dotenv.config();
connectDB();

const app = express();

app.use(cors());
app.use(express.json());
//routes
const authRoutes = require('./routes/authRoutes');
const groupRoutes = require('./routes/groupRoutes');


// Health check route
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Expense Splitter API is running' });
});
app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);



const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
