require('dotenv').config({ quiet: true });

process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection:', reason);
});

process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
});

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');//يقرا الكوكيز من طلبات المتصفح
const helmet = require('helmet');// تم إضافة helmet لتحسين الأمان
const rateLimit = require('express-rate-limit');

const { connectDB } = require('./config/db');

const app = express();

// ================= SECURITY MIDDLEWARE =================
app.use(helmet());

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5000,
    skip: () => process.env.NODE_ENV === 'development',
    message: { error: 'طلبات كثيرة جداً، حاول لاحقاً.' }
});

app.use(limiter);

// ================= CORS =================
const allowedOrigins = [
    process.env.CLIENT_ORIGIN || 'http://localhost:5173'
];

// التحقق من أصل الطلب للسماح فقط للأصول المصرح بها، مع دعم الطلبات بدون أصل 
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true // للسماح بإرسال الكوكيز مع الطلبات
}));

// ================= PARSERS =================
app.use(express.json());//تحليل الطلب بصيغة JSON ليفهمه السيرفر
app.use(cookieParser()); // تم التصحيح هنا ليتوافق مع الـ authMiddleware الخاص بك

// ================= ROUTES =================
//اي طلب  يتم توجيهه إلى المسارات المحددة في مجلد routes بناءً على نوع الطلب 
app.use('/auth', require('./routes/auth'));
app.use('/users', require('./routes/users'));
app.use('/roles', require('./routes/roles'));
app.use('/employees', require('./routes/employees'));
app.use('/doctors', require('./routes/doctors'));
app.use('/patients', require('./routes/patients'));
app.use('/appointments', require('./routes/appointments'));
app.use('/medical-records', require('./routes/medicalRecords'));
app.use('/prescriptions', require('./routes/prescriptions'));
app.use('/ai-reports', require('./routes/aiReports'));
app.use('/aiReports', require('./routes/aiReports'));
app.use('/personal-info', require('./routes/personalInfo'));
app.use('/dashboard', require('./routes/dashboard'));

// ================= HEALTH CHECK =================
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'Hospital System API Running Successfully'
    });
});

// ================= 404 HANDLER =================
app.use((req, res) => {
    res.status(404).json({
        error: `Route not found: ${req.originalUrl}`
    });
});

// ================= GLOBAL ERROR HANDLER =================
app.use((err, req, res, next) => {
    const route = /^\/(doctors|appointments)(?:\/|$)/.exec(req.originalUrl)?.[1];
    console.error(route ? `${route} Route Error:` : 'Server Error:', err);

    if (res.headersSent) {
        return next(err);
    }

    const sqlErrorNumber = err && (err.number || err.originalError?.info?.number);
    if (sqlErrorNumber === 2627) {
        return res.status(409).json({
            message: 'Duplicate data: a record with the same unique value already exists'
        });
    }
    if (sqlErrorNumber === 547) {
        return res.status(409).json({
            message: 'Operation cannot be completed because this record is linked to other records'
        });
    }
    if (sqlErrorNumber === 207) {
        return res.status(400).json({
            message: 'Invalid database column name used in the request'
        });
    }

    const statusCode = err.statusCode || err.status || 500;
    if (statusCode >= 400 && statusCode < 500) {
        return res.status(statusCode).json({
            message: err.message || 'Bad request'
        });
    }

    return res.status(500).json({
        message: 'Internal server error'
    });
});

// ================= START SERVER =================
const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {
        await connectDB();
    } catch (error) {
        console.error('❌ DB Connection Failed:', error.message || error);
    }

    const server = app.listen(PORT, () => {
        console.log(`🚀 Server running on port ${PORT}`);
    });

    server.on('error', (error) => {
        if (error && error.code === 'EADDRINUSE') {
            console.error(`Port ${PORT} is already in use. Please stop the process using this port or set a different PORT.`);
            return;
        }

        console.error('Server Listen Error:', error);
    });
};

startServer();