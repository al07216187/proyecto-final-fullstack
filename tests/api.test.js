require('dotenv').config();
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../server');

beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
});

afterAll(async () => {
    await mongoose.connection.close();
});

describe('Pruebas de API - Proyecto Final', () => {
    test('GET /api/tareas debe responder 200 y un arreglo', async () => {
        const res = await request(app).get('/api/tareas');
        expect(res.statusCode).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
    });

    test('POST /api/tareas sin token debe denegar acceso (401)', async () => {
        const res = await request(app)
            .post('/api/tareas')
            .send({ titulo: 'Tarea sin permiso' });
        expect(res.statusCode).toBe(401);
    });

    test('POST /api/login sin credenciales debe responder 400', async () => {
        const res = await request(app)
            .post('/api/login')
            .send({});
        expect(res.statusCode).toBe(400);
    });

    test('GET /api/externa/clima debe devolver datos del clima', async () => {
        const res = await request(app).get('/api/externa/clima?ciudad=hermosillo');
        expect(res.statusCode).toBe(200);
        expect(res.body).toHaveProperty('ciudad');
        expect(res.body).toHaveProperty('temperaturaC');
    });
});