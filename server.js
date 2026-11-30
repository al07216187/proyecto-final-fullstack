require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'clave_fallback';

// Middlewares globales
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Servir archivos del frontend

// Base de datos simulada en memoria para usuarios
const usuariosDB = [];

// Funciones auxiliares para manejo asíncrono de archivos
async function obtenerTareas() {
    try {
        const data = await fs.readFile('tareas.json', 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
}

async function guardarTareas(tareas) {
    await fs.writeFile('tareas.json', JSON.stringify(tareas, null, 2), 'utf8');
}

// Middleware de autenticación JWT
function autenticarToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Acceso denegado. Token no proporcionado.' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Token inválido o expirado.' });
        }
        req.user = user;
        next();
    });
}

// RUTAS DE AUTENTICACIÓN
app.post('/api/register', async (req, res, next) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
        }

        const existe = usuariosDB.find(u => u.username === username);
        if (existe) {
            return res.status(400).json({ error: 'El usuario ya existe' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        usuariosDB.push({ username, password: hashedPassword });

        res.status(201).json({ mensaje: 'Usuario registrado exitosamente' });
    } catch (error) {
        next(error);
    }
});

app.post('/api/login', async (req, res, next) => {
    try {
        const { username, password } = req.body;
        const usuario = usuariosDB.find(u => u.username === username);

        if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const token = jwt.sign({ username: usuario.username }, JWT_SECRET, { expiresIn: '2h' });
        res.json({ mensaje: 'Inicio de sesión exitoso', token, username: usuario.username });
    } catch (error) {
        next(error);
    }
});

// RUTAS CRUD DE TAREAS
app.get('/api/tareas', async (req, res, next) => {
    try {
        const tareas = await obtenerTareas();
        res.json(tareas);
    } catch (error) {
        next(error);
    }
});

app.post('/api/tareas', autenticarToken, async (req, res, next) => {
    try {
        const { titulo, descripcion } = req.body;
        if (!titulo) {
            return res.status(400).json({ error: 'El título es obligatorio' });
        }

        const tareas = await obtenerTareas();
        const nuevaTarea = {
            id: Date.now(),
            titulo,
            descripcion: descripcion || '',
            completada: false
        };

        tareas.push(nuevaTarea);
        await guardarTareas(tareas);

        res.status(201).json({ mensaje: 'Tarea creada con éxito', tarea: nuevaTarea });
    } catch (error) {
        next(error);
    }
});

app.put('/api/tareas/:id', autenticarToken, async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const { titulo, descripcion, completada } = req.body;
        const tareas = await obtenerTareas();

        const index = tareas.findIndex(t => t.id === id);
        if (index === -1) {
            return res.status(404).json({ error: 'Tarea no encontrada' });
        }

        tareas[index] = {
            ...tareas[index],
            titulo: titulo !== undefined ? titulo : tareas[index].titulo,
            descripcion: descripcion !== undefined ? descripcion : tareas[index].descripcion,
            completada: completada !== undefined ? completada : tareas[index].completada
        };

        await guardarTareas(tareas);
        res.json({ mensaje: 'Tarea actualizada', tarea: tareas[index] });
    } catch (error) {
        next(error);
    }
});

app.delete('/api/tareas/:id', autenticarToken, async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        let tareas = await obtenerTareas();

        const index = tareas.findIndex(t => t.id === id);
        if (index === -1) {
            return res.status(404).json({ error: 'Tarea no encontrada' });
        }

        tareas.splice(index, 1);
        await guardarTareas(tareas);

        res.json({ mensaje: 'Tarea eliminada exitosamente' });
    } catch (error) {
        next(error);
    }
});

// Middleware de errores centralizado
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, () => {
    console.log(`Servidor de Avance corriendo localmente en http://localhost:${PORT}`);
});