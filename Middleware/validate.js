const validate = (schema) => {
    return (req, res, next) => {
        const { error, value } = schema.validate(req.body, { abortEarly: false });

        if (error) {
            console.error('Request validation failed:', error.details.map(({ message, path, type }) => ({
                message,
                path,
                type
            })));
            return res.status(400).json({
                error: error.details[0].message
            });
        }

        req.body = value;
        next();
    };
};

module.exports = validate;