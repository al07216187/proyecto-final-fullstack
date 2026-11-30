require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const Usuario = require('./models/usuario');
const Tarea = require('./models/tarea');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'clave_fallback';
const MONGODB_URI = process.env.MONGODB_URI;

// Middlewares globales
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Conexión a MongoDB Atlas
async function conectarDB() {
    if (!MONGODB_URI) {
        console.error('Error: Falta configurar MONGODB_URI en el archivo .env');
        process.exit(1);
    }

    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Conectado exitosamente a MongoDB Atlas');
    } catch (error) {
        console.error('Error al conectar a MongoDB:', error.message);
        process.exit(1);
    }
}

// Middleware de autenticación JWT
function autenticarToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Acceso denegado. Token no proporcionado.' });
    }

    jwt.verify(token, JWT_SECRET, (err, payload) => {
        if (err) {
            return res.status(403).json({ error: 'Token inválido o expirado.' });
        }
        req.user = payload; // { id, username, role }
        next();
    });
}

// Middleware de autorización por rol
function autorizarRol(...rolesPermitidos) {
    return (req, res, next) => {
        if (!req.user || !rolesPermitidos.includes(req.user.role)) {
            return res.status(403).json({
                error: 'No tienes permisos suficientes para realizar esta acción.'
            });
        }
        next();
    };
}

// ==================== RUTAS DE AUTENTICACIÓN ====================
app.post('/api/register', async (req, res, next) => {
    try {
        const { username, password, role } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
        }

        const existe = await Usuario.findOne({ username: username.trim() });
        if (existe) {
            return res.status(400).json({ error: 'El usuario ya existe' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const rolAsignado = role === 'admin' ? 'admin' : 'usuario';

        const nuevoUsuario = await Usuario.create({
            username: username.trim(),
            password: hashedPassword,
            role: rolAsignado
        });

        res.status(201).json({
            mensaje: 'Usuario registrado exitosamente',
            usuario: {
                id: nuevoUsuario._id,
                username: nuevoUsuario.username,
                role: nuevoUsuario.role
            }
        });
    } catch (error) {
        next(error);
    }
});

app.post('/api/login', async (req, res, next) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
        }

        const usuario = await Usuario.findOne({ username: username.trim() });
        if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const token = jwt.sign(
            {
                id: usuario._id.toString(),
                username: usuario.username,
                role: usuario.role
            },
            JWT_SECRET,
            { expiresIn: '2h' }
        );

        res.json({
            mensaje: 'Inicio de sesión exitoso',
            token,
            username: usuario.username,
            role: usuario.role
        });
    } catch (error) {
        next(error);
    }
});

// Ruta protegida solo para administradores
app.get('/api/usuarios', autenticarToken, autorizarRol('admin'), async (req, res, next) => {
    try {
        const usuarios = await Usuario.find().select('-password').sort({ createdAt: -1 });
        res.json(usuarios);
    } catch (error) {
        next(error);
    }
});

// ==================== RUTAS CRUD DE TAREAS ====================
app.get('/api/tareas', async (req, res, next) => {
    try {
        const filtro = {};
        if (req.query.completada === 'true') filtro.completada = true;
        if (req.query.completada === 'false') filtro.completada = false;
        if (req.query.busqueda) {
            filtro.$or = [
                { titulo: { $regex: req.query.busqueda.trim(), $options: 'i' } },
                { descripcion: { $regex: req.query.busqueda.trim(), $options: 'i' } }
            ];
        }

        const tareas = await Tarea.find(filtro).sort({ createdAt: -1 });
        res.json(tareas);
    } catch (error) {
        next(error);
    }
});

app.post('/api/tareas', autenticarToken, async (req, res, next) => {
    try {
        const { titulo, descripcion } = req.body;
        if (!titulo || !titulo.trim()) {
            return res.status(400).json({ error: 'El título es obligatorio' });
        }

        const nuevaTarea = await Tarea.create({
            titulo: titulo.trim(),
            descripcion: descripcion ? descripcion.trim() : '',
            completada: false,
            creadoPor: req.user.id,
            autorUsername: req.user.username
        });

        res.status(201).json({
            mensaje: 'Tarea creada con éxito',
            tarea: nuevaTarea
        });
    } catch (error) {
        next(error);
    }
});

app.put('/api/tareas/:id', autenticarToken, async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: 'ID de tarea inválido' });
        }

        const tarea = await Tarea.findById(id);
        if (!tarea) {
            return res.status(404).json({ error: 'Tarea no encontrada' });
        }

        const esAutor = tarea.creadoPor.toString() === req.user.id;
        const esAdmin = req.user.role === 'admin';
        if (!esAutor && !esAdmin) {
            return res.status(403).json({ error: 'Solo el autor o un administrador puede modificar esta tarea' });
        }

        const { titulo, descripcion, completada } = req.body;
        if (titulo !== undefined) tarea.titulo = String(titulo).trim();
        if (descripcion !== undefined) tarea.descripcion = String(descripcion).trim();
        if (completada !== undefined) tarea.completada = Boolean(completada);

        await tarea.save();
        res.json({ mensaje: 'Tarea actualizada', tarea });
    } catch (error) {
        next(error);
    }
});

app.delete('/api/tareas/:id', autenticarToken, async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: 'ID de tarea inválido' });
        }

        const tarea = await Tarea.findById(id);
        if (!tarea) {
            return res.status(404).json({ error: 'Tarea no encontrada' });
        }

        const esAutor = tarea.creadoPor.toString() === req.user.id;
        const esAdmin = req.user.role === 'admin';
        if (!esAutor && !esAdmin) {
            return res.status(403).json({ error: 'Solo el autor o un administrador puede eliminar esta tarea' });
        }

        await tarea.deleteOne();
        res.json({ mensaje: 'Tarea eliminada exitosamente' });
    } catch (error) {
        next(error);
    }
});

// ==================== INTEGRACIÓN DE API EXTERNA (OPEN-METEO) ====================
const CIUDADES = {
    hermosillo: { nombre: 'Hermosillo, Sonora', lat: 29.0729, lon: -110.9559 },
    monterrey: { nombre: 'Monterrey, Nuevo León', lat: 25.6866, lon: -100.3161 },
    cdmx: { nombre: 'Ciudad de México', lat: 19.4326, lon: -99.1332 },
    guadalajara: { nombre: 'Guadalajara, Jalisco', lat: 20.6597, lon: -103.3496 }
};

app.get('/api/externa/clima', async (req, res) => {
    try {
        const claveCiudad = (req.query.ciudad || 'hermosillo').toLowerCase().trim();
        const ciudad = CIUDADES[claveCiudad] || CIUDADES.hermosillo;

        const url = `https://api.open-meteo.com/v1/forecast?latitude=${ciudad.lat}&longitude=${ciudad.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);

        const respuesta = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);

        if (!respuesta.ok) {
            return res.status(502).json({ error: 'La API externa de clima no respondió correctamente' });
        }

        const datos = await respuesta.json();
        const actual = datos.current || {};

        res.json({
            fuente: 'Open-Meteo API',
            ciudad: ciudad.nombre,
            temperaturaC: actual.temperature_2m,
            humedadRelativa: actual.relative_humidity_2m,
            vientoKmh: actual.wind_speed_10m,
            horaLocal: actual.time
        });
    } catch (error) {
        const mensajeError =
            error.name === 'AbortError'
                ? 'Tiempo de espera agotado al consultar la API externa'
                : 'No se pudo obtener la información de la API externa';
        res.status(503).json({ error: mensajeError });
    }
});

// Middleware de errores centralizado
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Error interno del servidor' });
});

if (require.main === module) {
    conectarDB().then(() => {
        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}`);
        });
    });
}

module.exports = app;