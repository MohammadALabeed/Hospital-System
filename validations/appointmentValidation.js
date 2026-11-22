const Joi = require('joi');

const appointmentStatuses = new Map([
    ['scheduled', 'Scheduled'],
    ['pending', 'Scheduled'],
    ['confirmed', 'Scheduled'],
    ['مجدول', 'Scheduled'],
    ['محجوز', 'Scheduled'],
    ['قيد الانتظار', 'Scheduled'],
    ['مؤكد', 'Scheduled'],
    ['completed', 'Completed'],
    ['مكتمل', 'Completed'],
    ['منتهي', 'Completed'],
    ['cancelled', 'Cancelled'],
    ['canceled', 'Cancelled'],
    ['ملغي', 'Cancelled'],
    ['ملغى', 'Cancelled']
]);

const parseAppointmentDate = (value) => {
    if (typeof value !== 'string') {
        return null;
    }

    const match = value.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?$/
    );
    if (!match) {
        return null;
    }

    const [, yearText, monthText, dayText, hourText, minuteText, secondText = '0', millisecondText = '0', timezone] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const hour = Number(hourText);
    const minute = Number(minuteText);
    const second = Number(secondText);
    const millisecond = Number(millisecondText.padEnd(3, '0'));
    if (year < 1753) {
        return null;
    }

    const localDateTime = new Date(Date.UTC(year, month - 1, day, hour, minute, second, millisecond));
    if (
        localDateTime.getUTCFullYear() !== year ||
        localDateTime.getUTCMonth() !== month - 1 ||
        localDateTime.getUTCDate() !== day ||
        localDateTime.getUTCHours() !== hour ||
        localDateTime.getUTCMinutes() !== minute ||
        localDateTime.getUTCSeconds() !== second
    ) {
        return null;
    }

    const date = timezone
        ? new Date(value)
        : localDateTime;

    if (
        Number.isNaN(date.getTime()) ||
        date.getUTCFullYear() < 1753 ||
        date.getUTCFullYear() > 9999
    ) {
        return null;
    }

    return date;
};

const appointmentDateSchema = Joi.string()
    .custom((value, helpers) => (
        parseAppointmentDate(value) ? value : helpers.error('date.format')
    ), 'datetime-local validation')
    .messages({
        'date.format': '"AppointmentDate" must be a valid local date and time'
    });

const appointmentStatusSchema = Joi.string()
    .trim()
    .custom((value, helpers) => {
        const status = appointmentStatuses.get(value.toLowerCase());
        return status || helpers.error('any.only');
    }, 'appointment status normalization')
    .messages({
        'any.only': '"Status" must be a supported English or Arabic appointment status'
    });

const createAppointmentSchema = Joi.object({
    PatientID: Joi.number()
        .integer()
        .positive()
        .required(),

    DoctorID: Joi.number()
        .integer()
        .positive()
        .required(),

    AppointmentDate: appointmentDateSchema.required(),

    Status: appointmentStatusSchema.required()
});

const updateAppointmentSchema = Joi.object({
    PatientID: Joi.number()
        .integer()
        .positive(),

    DoctorID: Joi.number()
        .integer()
        .positive(),

    AppointmentDate: appointmentDateSchema,

    Status: appointmentStatusSchema
}).min(1);

module.exports = {
    createAppointmentSchema,
    updateAppointmentSchema,
    parseAppointmentDate
};
