const express = require('express');
const router = express.Router();

const controller = require('../controllers/aiReportsController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');
const ROLES = require('../config/roles');

const validate = require('../middleware/validate');

const {
    createAIReportSchema,
    updateAIReportSchema
} = require('../validations/aiReportValidation');

// حماية جميع المسارات بتسجيل الدخول
router.use(authenticate);

// ==========================================
// استشارة المجلس الطبي الذكي (Medical Board)
// ==========================================
router.post(
    '/consult/:recordId',
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    controller.consultBoard
);

// ==========================================
// العمليات الأساسية السابقة (CRUD Operations)
// ==========================================

// READ
router.get(
    '/',
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    controller.getAll
);

router.get(
    '/:id',
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    controller.getById
);

// WRITE
router.post(
    '/',
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    validate(createAIReportSchema),
    controller.create
);

router.put(
    '/:id',
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    validate(updateAIReportSchema),
    controller.update
);

// DELETE
router.delete(
    '/:id',
    authorizeRoles(ROLES.ADMIN),
    controller.remove
);

module.exports = router;