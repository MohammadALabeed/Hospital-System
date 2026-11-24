const { sql } = require('../config/db');
const asyncHandler = require('../Middleware/asyncHandler');




const getAll = async (req, res, next) => {
    try {

        const result = await sql.query`
            SELECT * FROM Prescriptions
            ORDER BY PrescriptionID DESC
        `;
        return res.status(200).json(result.recordset);
    } catch (err) {
        console.error('Get All Prescriptions Error:', err);
        return next(err);
    }
};



const getById = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Prescription ID' });
        }

        const result = await sql.query`
            SELECT * FROM Prescriptions
            WHERE PrescriptionID = ${id}
        `;

        if (result.recordset.length === 0) {
            return res.status(404).json({ message: 'Prescription not found' });
        }

        return res.status(200).json(result.recordset[0]);
    } catch (err) {
        console.error('Get Prescription By ID Error:', err);
        return next(err);
    }
};



const getByRecordId = async (req, res, next) => {
    try {
        const recordId = parseInt(req.params.recordId);
        if (isNaN(recordId) || recordId <= 0) {
            return res.status(400).json({ message: 'Invalid Medical Record ID' });
        }

        const result = await sql.query`
            SELECT * FROM Prescriptions
            WHERE RecordID = ${recordId}
            ORDER BY PrescriptionID DESC
        `;

        return res.status(200).json(result.recordset);
    } catch (err) {
        console.error('Get Prescriptions By Record ID Error:', err);
        return next(err);
    }
};



const create = async (req, res, next) => {
    try {
        const { RecordID, Medication, Dosage, Notes } = req.body;

        if (!RecordID || !Medication || !Dosage) {
            return res.status(400).json({
                message: 'RecordID, Medication and Dosage are required'
            });
        }

        const recordExists = await sql.query`
            SELECT RecordID FROM MedicalRecords
            WHERE RecordID = ${RecordID}
        `;

        if (recordExists.recordset.length === 0) {
            return res.status(404).json({
                message: 'Medical record not found'
            });
        }

        const result = await sql.query`
            INSERT INTO Prescriptions (RecordID, Medication, Dosage, Notes)
            OUTPUT INSERTED.*
            VALUES (${RecordID}, ${Medication}, ${Dosage}, ${Notes})
        `;

        return res.status(201).json({
            message: 'Prescription created successfully',
            data: result.recordset[0]
        });
    } catch (err) {
        console.error('Create Prescription Error:', err);
        return next(err);
    }
};


const update = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Prescription ID' });
        }

        const { Medication, Dosage, Notes } = req.body;
        if (!Medication || !Dosage) {
            return res.status(400).json({ message: 'Medication and Dosage are required' });
        }

     
        const result = await sql.query`
            UPDATE Prescriptions
            SET Medication = ${Medication}, Dosage = ${Dosage}, Notes = ${Notes}
            OUTPUT INSERTED.*
            WHERE PrescriptionID = ${id}
        `;

        if (result.recordset.length === 0) {
            return res.status(404).json({ message: 'Prescription not found' });
        }

        return res.status(200).json({
            message: 'Prescription updated successfully',
            data: result.recordset[0]
        });
    } catch (err) {
        console.error('Update Prescription Error:', err);
        return next(err);
    }
};



const remove = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'Invalid Prescription ID' });
        }


        const result = await sql.query`
            DELETE FROM Prescriptions WHERE PrescriptionID = ${id};
            SELECT @@ROWCOUNT AS RowsAffected;
        `;

        if (result.recordset[0].RowsAffected === 0) {
            return res.status(404).json({ message: 'Prescription not found' });
        }

        return res.status(200).json({ message: 'Prescription deleted successfully' });
    } catch (err) {
        console.error('Delete Prescription Error:', err);
        return next(err);
    }
};

module.exports = {
    getAll: asyncHandler(getAll),
    getById: asyncHandler(getById),
    getByRecordId: asyncHandler(getByRecordId),
    create: asyncHandler(create),
    update: asyncHandler(update),
    remove: asyncHandler(remove)
};