const { sql, getPool } = require('../config/db');
const bcrypt = require('bcrypt');
const ROLES = require('../config/roles');
const asyncHandler = require('../Middleware/asyncHandler');

const patientDetailsQuery = `
    SELECT
        p.*,
        COALESCE(
            NULLIF(LTRIM(RTRIM(pi.FullName)), ''),
            u.Username
        ) AS FullName,
        pi.Email,
        pi.DateOfBirth,
        pi.Gender,
        pi.Address,
        COALESCE(
            NULLIF(LTRIM(RTRIM(pi.FullName)), ''),
            u.Username
        ) AS PatientName
    FROM Patients p
    LEFT JOIN Users u ON u.UserID = p.UserID
    OUTER APPLY (
        SELECT TOP 1 *
        FROM PersonalInfo
        WHERE UserID = p.UserID
        ORDER BY PersonalInfoID DESC
    ) pi
`;

// ==========================
// GET ALL PATIENTS
// ==========================
const getAll = async (req, res, next) => {
    try {
        const result = await sql.query(`
            ${patientDetailsQuery}
            ORDER BY p.PatientID DESC
        `);

        return res.status(200).json(result.recordset);

    } catch (err) {
        console.error('Get All Patients Error:', err);
        return next(err);
    }
};


// ==========================
// GET PATIENT BY ID
// ==========================
const getById = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);

        if (isNaN(id)) {
            return res.status(400).json({
                message: 'Invalid Patient ID'
            });
        }

        const result = await getPool().request()
            .input('PatientID', sql.Int, id)
            .query(`
                ${patientDetailsQuery}
                WHERE p.PatientID = @PatientID
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                message: 'Patient not found'
            });
        }

        return res.status(200).json(result.recordset[0]);

    } catch (err) {
        console.error('Get Patient By ID Error:', err);
        return next(err);
    }
};



const create = async (req, res, next) => {
    let transaction;
    let transactionStarted = false;
    let transactionCompleted = false;

    try {
        const {
            UserID,
            FirstName,
            LastName,
            Email,
            Username,
            Password,
            DateOfBirth,
            Gender,
            Address,
            BloodType
        } = req.body;

        const pool = getPool();
        let patient;

        if (UserID !== undefined) {
            const userResult = await pool.request()
                .input('UserID', sql.Int, UserID)
                .query('SELECT UserID FROM Users WHERE UserID = @UserID');

            if (userResult.recordset.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            const result = await pool.request()
                .input('UserID', sql.Int, UserID)
                .input('BloodType', sql.NVarChar(5), BloodType)
                .query(`
                    INSERT INTO Patients (UserID, BloodType)
                    OUTPUT INSERTED.*
                    VALUES (@UserID, @BloodType)
                `);
            patient = result.recordset[0];
        } else {
            const passwordHash = await bcrypt.hash(Password, 10);
            transaction = new sql.Transaction(pool);
            await transaction.begin();
            transactionStarted = true;

            const userResult = await new sql.Request(transaction)
                .input('Username', sql.NVarChar(50), Username)
                .input('PasswordHash', sql.NVarChar(255), passwordHash)
                .input('RoleID', sql.Int, ROLES.PATIENT)
                .query(`
                    INSERT INTO Users (Username, PasswordHash, RoleID, IsActive)
                    OUTPUT INSERTED.UserID
                    VALUES (@Username, @PasswordHash, @RoleID, 1)
                `);
            const newUserID = userResult.recordset[0].UserID;

            await new sql.Request(transaction)
                .input('UserID', sql.Int, newUserID)
                .input('FullName', sql.NVarChar(150), `${FirstName.trim()} ${LastName.trim()}`)
                .input('Email', sql.NVarChar(100), Email)
                .input('Address', sql.NVarChar(255), Address)
                .input('DateOfBirth', sql.DateTime, DateOfBirth ? new Date(DateOfBirth) : null)
                .input('Gender', sql.NVarChar(10), Gender)
                .query(`
                    INSERT INTO PersonalInfo
                        (UserID, FullName, Email, Address, DateOfBirth, Gender)
                    VALUES
                        (@UserID, @FullName, @Email, @Address, @DateOfBirth, @Gender)
                `);

            const patientResult = await new sql.Request(transaction)
                .input('UserID', sql.Int, newUserID)
                .input('BloodType', sql.NVarChar(5), BloodType)
                .query(`
                    INSERT INTO Patients (UserID, BloodType)
                    OUTPUT INSERTED.PatientID
                    VALUES (@UserID, @BloodType)
                `);

            const detailsResult = await new sql.Request(transaction)
                .input('PatientID', sql.Int, patientResult.recordset[0].PatientID)
                .query(`
                    ${patientDetailsQuery}
                    WHERE p.PatientID = @PatientID
                `);

            patient = detailsResult.recordset[0];
            await transaction.commit();
            transactionCompleted = true;
        }

        return res.status(201).json({
            message: 'Patient created successfully',
            data: patient
        });

    } catch (err) {
        if (transactionStarted && !transactionCompleted && transaction._aborted === false) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error('Rollback Patient Creation Error:', rollbackError);
            }
        }
        console.error('Create Patient Error:', err);
        return next(err);
    }
};



const update = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);

        if (isNaN(id)) {
            return res.status(400).json({
                message: 'Invalid Patient ID'
            });
        }

        const { BloodType } = req.body;

        if (!BloodType) {
            return res.status(400).json({
                message: 'BloodType is required'
            });
        }

      
        const result = await sql.query`
            UPDATE Patients
            SET BloodType = ${BloodType}
            OUTPUT INSERTED.*
            WHERE PatientID = ${id}
        `;

    
        if (result.recordset.length === 0) {
            return res.status(404).json({
                message: 'Patient not found'
            });
        }

        return res.status(200).json({
            message: 'Patient updated successfully',
            data: result.recordset[0]
        });

    } catch (err) {
        console.error('Update Patient Error:', err);
        return next(err);
    }
};



const remove = async (req, res, next) => {
    try {
        const id = parseInt(req.params.id);

        if (isNaN(id)) {
            return res.status(400).json({
                message: 'Invalid Patient ID'
            });
        }

      
        const result = await sql.query`
            DELETE FROM Patients WHERE PatientID = ${id};
            SELECT @@ROWCOUNT AS RowsAffected;
        `;

        if (result.recordset[0].RowsAffected === 0) {
            return res.status(404).json({
                message: 'Patient not found'
            });
        }

        return res.status(200).json({
            message: 'Patient deleted successfully'
        });

    } catch (err) {
        console.error('Delete Patient Error:', err);

        const sqlErrorNumber = err && (err.number || err.originalError?.info?.number);
        if (sqlErrorNumber === 547) {
            return res.status(409).json({
                message: 'Cannot delete patient because it is linked to appointments, medical records, or other records.'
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