const { sql } = require('../config/db');

const getStats = async (req, res) => {
    try {
        const result = await sql.query(`
            SELECT
                (SELECT COUNT(*) FROM Patients) AS totalPatients,
                (SELECT COUNT(*) FROM Doctors) AS totalDoctors,
                (SELECT COUNT(*) FROM Employees) AS totalEmployees,
                (SELECT COUNT(*) FROM Appointments) AS totalAppointments,
                (SELECT COUNT(*) FROM MedicalRecords) AS totalRecords,
                (SELECT COUNT(*) FROM AIReports) AS totalAIReports
        `);

        res.status(200).json(result.recordset[0]);
    } catch (err) {
        console.error('Get Dashboard Stats Error:', err);
        res.status(500).json({
            message: 'Internal server error'
        });
    }
};

module.exports = {
    getStats
};
