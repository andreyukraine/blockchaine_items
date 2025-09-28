const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

// Імпортуємо API маршрути
const apiRoutes = require('./routes/api');

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Вказуємо правильний шлях до статичних файлів
app.use(express.static(path.join(__dirname, '../public')));

// Підключаємо API маршрути з шляхом /blockchain
app.use('/blockchain', apiRoutes);

// Обробка головної сторінки
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Обробка всіх інших GET запитів (для SPA)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Обробка помилок
app.use((error, req, res, next) => {
    console.error('Error:', error);
    res.status(500).json({ 
        success: false, 
        error: 'Internal server error' 
    });
});

// Запуск сервера
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || 'localhost';

app.listen(PORT, HOST, () => {
    console.log('🚀 Blockchain Server Started!');
    console.log(`📍 Port: ${PORT}`);
    console.log(`🌐 Host: ${HOST}`);
    console.log(`📊 API available at: http://${HOST}:${PORT}/blockchain`);
    console.log(`🔗 Blockchain info: http://${HOST}:${PORT}/blockchain/info`);
    console.log(`📱 Frontend: http://${HOST}:${PORT}`);
});

module.exports = app;