const mongoose = require('mongoose');

const tareaSchema = new mongoose.Schema(
    {
        titulo: {
            type: String,
            required: [true, 'El título es obligatorio'],
            trim: true
        },
        descripcion: {
            type: String,
            default: '',
            trim: true
        },
        completada: {
            type: Boolean,
            default: false
        },
        creadoPor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Usuario',
            required: true
        },
        autorUsername: {
            type: String,
            required: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Tarea', tareaSchema);