const { sql } = require('../config/db');
const asyncHandler = require('../Middleware/asyncHandler');



const getAll = async (req, res, next) => {
    try {
        const result = await sql.query(`
            SELECT
                r.*,
                COALESCE(
                    NULLIF(LTRIM(RTRIM(patientInfo.FullName)), ''),
                    patientUser.Username
                ) AS PatientName,
                COALESCE(
                    NULLIF(LTRIM(RTRIM(doctorInfo.FullName)), ''),
                    doctorUser.Username
                ) AS DoctorName
            FROM MedicalRecords r
            LEFT JOIN Patients p ON p.PatientID = r.PatientID
            LEFT JOIN Users patientUser ON patientUser.UserID = p.UserID
            OUTER APPLY (
                SELECT TOP 1 FullName
                FROM PersonalInfo
                WHERE UserID = p.UserID
                ORDER BY PersonalInfoID DESC
            ) patientInfo
            LEFT JOIN Doctors d ON d.DoctorID = r.DoctorID
            LEFT JOIN Users doctorUser ON doctorUser.UserID = d.UserID
            OUTER APPLY (
                SELECT TOP 1 FullName
                FROM PersonalInfo
                WHERE UserID = d.UserID
                ORDER BY PersonalInfoID DESC
            ) doctorInfo
            ORDER BY r.RecordID DESC
        `);
        return res.status(200).json(result.recordset);
    } catch (err) {
        console.error('Get All Medical Records Error:', err);
        return next(err);
    }
};




const getById = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Record ID' });
        }

        const result = await sql.query`
            SELECT * FROM MedicalRecords
            WHERE RecordID = ${id}
        `;

        if (result.recordset.length === 0) {
            return res.status(404).json({ message: 'Medical record not found' });
        }

        return res.status(200).json(result.recordset[0]);
    } catch (err) {
        console.error('Get Medical Record By ID Error:', err);
        return next(err);
    }
};


const create = async (req, res, next) => {
    try {
        const { PatientID, DoctorID, Diagnosis, TreatmentPlan, XRayImagePath } = req.body;

        

        const result = await sql.query`
            INSERT INTO MedicalRecords (PatientID, DoctorID, Diagnosis, TreatmentPlan, XRayImagePath)
            OUTPUT INSERTED.*
            VALUES (${PatientID}, ${DoctorID}, ${Diagnosis}, ${TreatmentPlan}, ${XRayImagePath})
        `;

        return res.status(201).json({
            message: 'Medical record created successfully',
            data: result.recordset[0]
        });
    } catch (err) {
        console.error('Create Medical Record Error:', err);
        return next(err);
    }
};



const update = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Record ID' });
        }

        const { PatientID, DoctorID, Diagnosis, TreatmentPlan, XRayImagePath } = req.body;

        const existingResult = await sql.query`
            SELECT * FROM MedicalRecords
            WHERE RecordID = ${id}
        `;

        if (existingResult.recordset.length === 0) {
            return res.status(404).json({ message: 'Medical record not found' });
        }

        const existingRecord = existingResult.recordset[0];
        const result = await sql.query`
            UPDATE MedicalRecords
            SET
                PatientID = ${PatientID === undefined ? existingRecord.PatientID : PatientID},
                DoctorID = ${DoctorID === undefined ? existingRecord.DoctorID : DoctorID},
                Diagnosis = ${Diagnosis === undefined ? existingRecord.Diagnosis : Diagnosis},
                TreatmentPlan = ${TreatmentPlan === undefined ? existingRecord.TreatmentPlan : TreatmentPlan},
                XRayImagePath = ${XRayImagePath === undefined ? existingRecord.XRayImagePath : XRayImagePath},
                UpdatedAt = GETDATE()
            OUTPUT INSERTED.*
            WHERE RecordID = ${id}
        `;

        if (result.recordset.length === 0) {
            return res.status(404).json({ message: 'Medical record not found' });
        }

        return res.status(200).json({
            message: 'Medical record updated successfully',
            data: result.recordset[0]
        });
    } catch (err) {
        console.error('Update Medical Record Error:', err);
        return next(err);
    }
};


const remove = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Record ID' });
        }

        const result = await sql.query`
            DELETE FROM MedicalRecords WHERE RecordID = ${id};
            SELECT @@ROWCOUNT AS RowsAffected;
        `;

        if (result.recordset[0].RowsAffected === 0) {
            return res.status(404).json({ message: 'Medical record not found' });
        }

        return res.status(200).json({ message: 'Medical record deleted successfully' });
    } catch (err) {
        console.error('Delete Medical Record Error:', err);

        const sqlErrorNumber = err && (err.number || err.originalError?.info?.number);
        if (sqlErrorNumber === 547) {
            return res.status(409).json({
                message: 'Cannot delete medical record because it is linked to prescriptions, AI reports, or other records.'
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