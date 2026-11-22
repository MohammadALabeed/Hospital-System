const Joi = require('joi');

const bloodTypeSchema = Joi.string()
    .valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-');

const linkExistingPatientSchema = Joi.object({
    UserID: Joi.number()
        .integer()
        .positive()
        .required(),
    BloodType: bloodTypeSchema
});

const registerPatientSchema = Joi.object({
    FirstName: Joi.string()
        .trim()
        .max(74)
        .required(),
    LastName: Joi.string()
        .trim()
        .max(75)
        .required(),
    Email: Joi.string()
        .email()
        .max(100)
        .required(),
    Username: Joi.string()
        .min(3)
        .max(50)
        .alphanum()
        .required(),
    Password: Joi.string()
        .min(8)
        .required(),
    DateOfBirth: Joi.date()
        .required(),
    Gender: Joi.string()
        .valid('Male', 'Female')
        .required(),
    Address: Joi.string()
        .max(255)
        .allow('', null)
        .required(),
    BloodType: bloodTypeSchema.required()
});

const createPatientSchema = Joi.alternatives().try(
    registerPatientSchema,
    linkExistingPatientSchema
);

const updatePatientSchema = Joi.object({
    BloodType: bloodTypeSchema
}).min(1);

module.exports = {
    createPatientSchema,
    updatePatientSchema
};
