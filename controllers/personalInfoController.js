const { sql } = require('../config/db');
const asyncHandler = require('../Middleware/asyncHandler');




const getAll = async (req, res, next) => {

    try {

        const result = await sql.query(`
            SELECT * FROM PersonalInfo
            ORDER BY PersonalInfoID DESC
        `);

        return res.status(200).json(result.recordset);

    } catch (err) {

        console.error('Get All Personal Info Error:', err);

        return next(err);
    }
};





const getById = async (req, res, next) => {

    try {

        const id = parseInt(req.params.id);

        if (isNaN(id)) {
            return res.status(400).json({
                message: 'Invalid PersonalInfo ID'
            });
        }

        const result = await sql.query`
            SELECT * FROM PersonalInfo
            WHERE PersonalInfoID = ${id}
        `;

        if (result.recordset.length === 0) {
            return res.status(404).json({
                message: 'Personal info not found'
            });
        }

        return res.status(200).json(result.recordset[0]);

    } catch (err) {

        console.error('Get Personal Info By ID Error:', err);

        return next(err);
    }
};




const create = async (req, res, next) => {

    try {

        const {
            UserID,
            FullName,
            Email,
            Address,
            DateOfBirth,
            Gender
        } = req.body;

    
        
        const result = await sql.query`
            UPDATE PersonalInfo
            SET
                FullName = ${FullName},
                Email = ${Email},
                Address = ${Address},
                DateOfBirth = ${DateOfBirth},
                Gender = ${Gender}
            WHERE PersonalInfoID = (
                SELECT TOP 1 PersonalInfoID
                FROM PersonalInfo
                WHERE UserID = ${UserID}
                ORDER BY PersonalInfoID DESC
            );

            IF @@ROWCOUNT = 0
            BEGIN
                INSERT INTO PersonalInfo
                (
                    UserID,
                    FullName,
                    Email,
                    Address,
                    DateOfBirth,
                    Gender
                )
                VALUES
                (
                    ${UserID},
                    ${FullName},
                    ${Email},
                    ${Address},
                    ${DateOfBirth},
                    ${Gender}
                );
            END;

            SELECT TOP 1 *
            FROM PersonalInfo
            WHERE UserID = ${UserID}
            ORDER BY PersonalInfoID DESC;
        `;

        return res.status(201).json({
            message: 'Personal info created successfully',
            data: result.recordset[0]
        });

    } catch (err) {

        console.error('Create Personal Info Error:', err);

        return next(err);
    }
};





const update = async (req, res, next) => {

    try {

        const id = parseInt(req.params.id);

        if (isNaN(id)) {
            return res.status(400).json({
                message: 'Invalid PersonalInfo ID'
            });
        }

        const {
            FullName,
            Email,
            Address,
            DateOfBirth,
            Gender
        } = req.body;

        if (
            !FullName ||
            !Email ||
            !DateOfBirth ||
            !Gender
        ) {
            return res.status(400).json({
                message: 'Required fields are missing'
            });
        }

      
        const check = await sql.query`
            SELECT * FROM PersonalInfo
            WHERE PersonalInfoID = ${id}
        `;

        if (check.recordset.length === 0) {
            return res.status(404).json({
                message: 'Personal info not found'
            });
        }

        await sql.query`
            UPDATE PersonalInfo
            SET
                FullName = ${FullName},
                Email = ${Email},
                Address = ${Address},
                DateOfBirth = ${DateOfBirth},
                Gender = ${Gender}
            WHERE PersonalInfoID = ${id}
        `;

        return res.status(200).json({
            message: 'Personal info updated successfully'
        });

    } catch (err) {

        console.error('Update Personal Info Error:', err);

        return next(err);
    }
};



const remove = async (req, res, next) => {

    try {

        const id = parseInt(req.params.id);

        if (isNaN(id)) {
            return res.status(400).json({
                message: 'Invalid PersonalInfo ID'
            });
        }

       
        const check = await sql.query`
            SELECT * FROM PersonalInfo
            WHERE PersonalInfoID = ${id}
        `;

        if (check.recordset.length === 0) {
            return res.status(404).json({
                message: 'Personal info not found'
            });
        }

        await sql.query`
            DELETE FROM PersonalInfo
            WHERE PersonalInfoID = ${id}
        `;

        return res.status(200).json({
            message: 'Personal info deleted successfully'
        });

    } catch (err) {

        console.error('Delete Personal Info Error:', err);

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