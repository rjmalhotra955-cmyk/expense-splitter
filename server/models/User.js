const mongoose = require('mongoose')
const jwt = require('jsonwebtoken')

const userSchema = mongoose.Schema(
    {
        name: 
        {
            type: String,
            required: [true, 'Please add a name'],
            trim:true,
        },
        email: 
        {
            type: String,
            required: [true, 'Please add an email'],
            unique:true,
            lowercase:true,
            trim:true,
        },
        passwordHash:
        {
            type: String,
            required: true,
            select: false,
        },
    },
    {
        timestamps: true
    }
);



module.exports = mongoose.model('User', userSchema);