require('dotenv').config();
const express = require('express');
const path = require('path');
const app = express();
const dbConnection = require('./database/dbConnection.js');
const userRouter = require('./routes/userRouter');
const emailService = require('./services/emailService');



app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const session = require('express-session');
app.use(session({
    secret: process.env.SESSION_SECRET || 'car-hub-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false, // Set to true if using HTTPS
        maxAge: 1000 * 60 * 60 * 24 // 1 day
    }
}));

// Vercel imports this file instead of running it directly, so initialize the
// database from middleware. dbConnection() caches its promise after the first
// successful connection in each warm serverless instance.
app.use(async (req, res, next) => {
    try {
        await dbConnection();
        next();
    } catch (err) {
        console.error('Unable to initialize database:', err.message);
        res.status(503).send('Database connection unavailable');
    }
});

// serve css and other static files
app.use(express.static(path.join(__dirname, 'public')));

// use router
app.use('/', userRouter);

const startServer = async () => {
    await dbConnection();
    await emailService.verifyEmailConnection();

    const port = process.env.PORT || 3000;
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
};

if (require.main === module) {
    startServer().catch((err) => {
        console.error('Unable to start server:', err.message);
        process.exitCode = 1;
    });
}

module.exports = app;
