const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: [true, 'El nombre de usuario es obligatorio'],
            unique: true,
            trim: true,
            minlength: [3, 'El usuario debe tener al menos 3 caracteres']
        },
        password: {
            type: String,
            required: [true, 'La contraseña es obligatoria'],
            minlength: [6, 'La contraseña debe tener al menos 6 caracteres']
        },
        role: {
            type: String,
            enum: ['usuario', 'admin'],
            default: 'usuario'
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Usuario', usuarioSchema);