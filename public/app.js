const API_URL = 'http://localhost:3000/api';
let token = localStorage.getItem('jwt_token') || null;
let isLoginMode = true;

// Elementos del DOM
const authCard = document.getElementById('auth-card');
const appDashboard = document.getElementById('app-dashboard');
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authBtn = document.getElementById('btn-auth');
const authSwitchMsg = document.getElementById('auth-switch-msg');
const authToggle = document.getElementById('auth-toggle');
const authError = document.getElementById('auth-error');
const userBadge = document.getElementById('user-badge');
const btnLogout = document.getElementById('btn-logout');

const taskForm = document.getElementById('task-form');
const taskTitle = document.getElementById('task-title');
const taskDesc = document.getElementById('task-desc');
const taskList = document.getElementById('task-list');

// Cambiar entre Modo Login y Modo Registro
authToggle.addEventListener('click', (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    authTitle.textContent = isLoginMode ? 'Iniciar Sesión' : 'Registrar Cuenta';
    authBtn.textContent = isLoginMode ? 'Ingresar' : 'Registrarse';
    authSwitchMsg.textContent = isLoginMode ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?';
    authToggle.textContent = isLoginMode ? 'Registrarse' : 'Iniciar Sesión';
    authError.classList.add('hidden');
});

// Manejo de Formulario de Autenticación
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();

    const endpoint = isLoginMode ? '/login' : '/register';

    try {
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.error || 'Ocurrió un error');
        }

        if (isLoginMode) {
            token = data.token;
            localStorage.setItem('jwt_token', token);
            localStorage.setItem('username', data.username);
            mostrarDashboard();
        } else {
            alert('¡Usuario registrado con éxito! Ahora puedes iniciar sesión.');
            authToggle.click();
        }
    } catch (err) {
        authError.textContent = err.message;
        authError.classList.remove('hidden');
    }
});

// Cerrar Sesión
btnLogout.addEventListener('click', () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('username');
    token = null;
    mostrarAuth();
});

function mostrarDashboard() {
    authCard.classList.add('hidden');
    appDashboard.classList.remove('hidden');
    userBadge.textContent = localStorage.getItem('username') || 'Usuario';
    cargarTareas();
}

function mostrarAuth() {
    authCard.classList.remove('hidden');
    appDashboard.classList.add('hidden');
}

// Cargar Lista de Tareas
async function cargarTareas() {
    try {
        const res = await fetch(`${API_URL}/tareas`);
        const tareas = await res.json();

        taskList.innerHTML = '';
        tareas.forEach(tarea => {
            const li = document.createElement('li');
            li.className = `task-item ${tarea.completada ? 'completed' : ''}`;
            li.innerHTML = `
                <div>
                    <h4>${tarea.titulo}</h4>
                    <p>${tarea.descripcion}</p>
                </div>
                <div class="task-actions">
                    <button onclick="toggleTarea(${tarea.id}, ${!tarea.completada})" class="btn btn-sm btn-primary">
                        ${tarea.completada ? 'Desmarcar' : 'Completar'}
                    </button>
                    <button onclick="eliminarTarea(${tarea.id})" class="btn btn-sm btn-danger">Eliminar</button>
                </div>
            `;
            taskList.appendChild(li);
        });
    } catch (err) {
        console.error('Error al cargar tareas:', err);
    }
}

// Agregar Tarea
taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titulo = taskTitle.value.trim();
    const descripcion = taskDesc.value.trim();

    try {
        const res = await fetch(`${API_URL}/tareas`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ titulo, descripcion })
        });

        if (!res.ok) throw new Error('Error al guardar tarea');

        taskTitle.value = '';
        taskDesc.value = '';
        cargarTareas();
    } catch (err) {
        alert('Error: ' + err.message);
    }
});

// Cambiar Estado de Tarea
async function toggleTarea(id, completada) {
    try {
        const res = await fetch(`${API_URL}/tareas/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ completada })
        });

        if (!res.ok) throw new Error('Error al actualizar');
        cargarTareas();
    } catch (err) {
        alert(err.message);
    }
}

// Eliminar Tarea
async function eliminarTarea(id) {
    if (!confirm('¿Deseas eliminar esta tarea?')) return;

    try {
        const res = await fetch(`${API_URL}/tareas/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!res.ok) throw new Error('Error al eliminar');
        cargarTareas();
    } catch (err) {
        alert(err.message);
    }
}

// Carga Inicial
if (token) {
    mostrarDashboard();
} else {
    mostrarAuth();
}