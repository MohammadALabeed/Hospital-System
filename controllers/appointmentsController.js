const { sql, getPool } = require('../config/db');
const { parseAppointmentDate } = require('../validations/appointmentValidation');
const asyncHandler = require('../Middleware/asyncHandler');

// GET ALL APPOINTMENTS
const getAll = async (req, res, next) => {
    try {
        const result = await sql.query(`
            SELECT
                a.*,
                COALESCE(
                    NULLIF(LTRIM(RTRIM(patientInfo.FullName)), ''),
                    patientUser.Username
                ) AS PatientName,
                COALESCE(
                    NULLIF(LTRIM(RTRIM(doctorInfo.FullName)), ''),
                    doctorUser.Username
                ) AS DoctorName
            FROM Appointments a
            LEFT JOIN Patients p ON p.PatientID = a.PatientID
            LEFT JOIN Users patientUser ON patientUser.UserID = p.UserID
            OUTER APPLY (
                SELECT TOP 1 FullName
                FROM PersonalInfo
                WHERE UserID = p.UserID
                ORDER BY PersonalInfoID DESC
            ) patientInfo
            LEFT JOIN Doctors d ON d.DoctorID = a.DoctorID
            LEFT JOIN Users doctorUser ON doctorUser.UserID = d.UserID
            OUTER APPLY (
                SELECT TOP 1 FullName
                FROM PersonalInfo
                WHERE UserID = d.UserID
                ORDER BY PersonalInfoID DESC
            ) doctorInfo
            ORDER BY a.AppointmentID DESC
        `);
        return res.status(200).json(result.recordset);
    } catch (err) {
        console.error('Get All Appointments Error:', err);
        return next(err);
    }
};



const getById = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Appointment ID' });
        }

        const result = await sql.query`
            SELECT * FROM Appointments
            WHERE AppointmentID = ${id}
        `;

        if (result.recordset.length === 0) {
            return res.status(404).json({ message: 'Appointment not found' });
        }

        return res.status(200).json(result.recordset[0]);
    } catch (err) {
        console.error('Get Appointment By ID Error:', err);
        return next(err);
    }
};



const create = async (req, res, next) => {
    try {
        const { PatientID, DoctorID, AppointmentDate, Status } = req.body;

        const appointmentDate = parseAppointmentDate(AppointmentDate);
        if (!appointmentDate) {
            console.error('Create Appointment Validation Error: invalid AppointmentDate', AppointmentDate);
            return res.status(400).json({ message: 'AppointmentDate must be a valid local date and time' });
        }

        const result = await getPool().request()
            .input('PatientID', sql.Int, PatientID)
            .input('DoctorID', sql.Int, DoctorID)
            .input('AppointmentDate', sql.DateTime, appointmentDate)
            .input('Status', sql.NVarChar, Status)
            .query(`
                INSERT INTO Appointments (PatientID, DoctorID, AppointmentDate, Status)
                OUTPUT INSERTED.*
                VALUES (@PatientID, @DoctorID, @AppointmentDate, @Status)
            `);

        return res.status(201).json({
            message: 'Appointment created successfully',
            data: result.recordset[0]
        });
    } catch (err) {
        console.error('Create Appointment Error:', err);

        const sqlErrorNumber = err && (err.number || err.originalError?.info?.number);
        if (sqlErrorNumber === 547) {
            return res.status(400).json({
                message: 'Invalid PatientID or DoctorID'
            });
        }

        return next(err);
    }
};



const update = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        const { PatientID, DoctorID, AppointmentDate, Status } = req.body;

        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Appointment ID' });
        }
        if (!PatientID || !DoctorID || !AppointmentDate || !Status) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        const appointmentDate = parseAppointmentDate(AppointmentDate);
        if (!appointmentDate) {
            return res.status(400).json({ message: 'AppointmentDate must be a valid local date and time' });
        }

        const result = await getPool().request()
            .input('AppointmentID', sql.Int, id)
            .input('PatientID', sql.Int, PatientID)
            .input('DoctorID', sql.Int, DoctorID)
            .input('AppointmentDate', sql.DateTime, appointmentDate)
            .input('Status', sql.NVarChar, Status)
            .query(`
                UPDATE Appointments
                SET
                    PatientID = @PatientID,
                    DoctorID = @DoctorID,
                    AppointmentDate = @AppointmentDate,
                    Status = @Status
                OUTPUT INSERTED.*
                WHERE AppointmentID = @AppointmentID
            `);

        if (!result.recordset || result.recordset.length === 0) {
            return res.status(404).json({ message: 'Appointment not found' });
        }

        return res.status(200).json({
            message: 'Appointment updated successfully',
            data: result.recordset[0]
        });
    } catch (err) {
        console.error('Update Appointment Error:', err);

        const sqlErrorNumber = err && (err.number || err.originalError?.info?.number);
        if (sqlErrorNumber === 547) {
            return res.status(400).json({
                message: 'Invalid PatientID or DoctorID'
            });
        }

        return next(err);
    }
};



const remove = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Appointment ID' });
        }

        const result = await sql.query`
            DELETE FROM Appointments WHERE AppointmentID = ${id};
            SELECT @@ROWCOUNT AS RowsAffected;
        `;

        if (!result.recordset || result.recordset.length === 0 || result.recordset[0].RowsAffected === 0) {
            return res.status(404).json({ message: 'Appointment not found' });
        }

        return res.status(200).json({ message: 'Appointment deleted successfully' });
    } catch (err) {
        console.error('Delete Appointment Error:', err);

        const sqlErrorNumber = err && (err.number || err.originalError?.info?.number);
        if (sqlErrorNumber === 547) {
            return res.status(400).json({
                message: 'لا يمكن حذف موعد مرتبط بسجل طبي'
            });
        }

        return next(err);
    }
};

module.exports = {
    getAll: asyncHandler(getAll),
    getById: asyncHandler(getById),
    create: asyncHandler(create),
    update: asyncHandler(update),
    remove: asyncHandler(remove)
};