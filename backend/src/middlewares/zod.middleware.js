const validate = (schema) => (req, res, next) => {
    try {
        schema.parse(req.body);
        next();
    } catch (error) {
        // Return the first validation error message to match frontend styling/alerts
        const errorMsg = error.errors ? error.errors[0].message : "Validation error";
        return res.status(400).json({ message: errorMsg });
    }
};

export { validate };
