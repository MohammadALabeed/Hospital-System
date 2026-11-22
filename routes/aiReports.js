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

// ==========================================
// مسارات محددة أولاً لتجنب التقاطها بواسطة /:id
// ==========================================
router.post(
    '/consult/:recordId',
    authenticate,
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    controller.consultBoard
);

router.get(
    '/record/:recordId',
    authenticate,
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    controller.getByRecordId
);

// ==========================================
// العمليات الأساسية السابقة (CRUD Operations)
// ==========================================

// READ
router.get(
    '/',
    authenticate,
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    controller.getAll
);

router.get(
    '/:id',
    authenticate,
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    controller.getById
);

// WRITE
router.post(
    '/',
    authenticate,
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    validate(createAIReportSchema),
    controller.create
);

router.put(
    '/:id',
    authenticate,
    authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
    validate(updateAIReportSchema),
    controller.update
);

// DELETE
router.delete(
    '/:id',
    authenticate,
    authorizeRoles(ROLES.ADMIN),
    controller.remove
);

module.exports = router;