const API_URL = '/api';
let token = localStorage.getItem('jwt_token') || null;
let currentUser = localStorage.getItem('username') || null;
let currentRole = localStorage.getItem('role') || 'usuario';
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
const roleGroup = document.getElementById('role-group');

const userBadge = document.getElementById('user-badge');
const btnLogout = document.getElementById('btn-logout');
const btnAdminUsers = document.getElementById('btn-admin-users');
const adminPanel = document.getElementById('admin-panel');
const usersList = document.getElementById('users-list');

const citySelect = document.getElementById('city-select');
const weatherInfo = document.getElementById('weather-info');

const taskForm = document.getElementById('task-form');
const taskTitle = document.getElementById('task-title');
const taskDesc = document.getElementById('task-desc');
const taskList = document.getElementById('task-list');
const filterSearch = document.getElementById('filter-search');
const filterStatus = document.getElementById('filter-status');

// Cambiar entre Modo Login y Modo Registro
authToggle.addEventListener('click', (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    authTitle.textContent = isLoginMode ? 'Iniciar Sesión' : 'Registrar Cuenta';
    authBtn.textContent = isLoginMode ? 'Ingresar' : 'Registrarse';
    authSwitchMsg.textContent = isLoginMode ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?';
    authToggle.textContent = isLoginMode ? 'Registrarse' : 'Iniciar Sesión';
    roleGroup.classList.toggle('hidden', isLoginMode);
    authError.classList.add('hidden');
});

// Manejo de Formulario de Autenticación
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const role = document.getElementById('role').value;

    const endpoint = isLoginMode ? '/login' : '/register';
    const payload = isLoginMode ? { username, password } : { username, password, role };

    try {
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.error || 'Ocurrió un error');
        }

        if (isLoginMode) {
            token = data.token;
            currentUser = data.username;
            currentRole = data.role || 'usuario';
            localStorage.setItem('jwt_token', token);
            localStorage.setItem('username', currentUser);
            localStorage.setItem('role', currentRole);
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
    localStorage.removeItem('role');
    token = null;
    currentUser = null;
    currentRole = 'usuario';
    adminPanel.classList.add('hidden');
    mostrarAuth();
});

function mostrarDashboard() {
    authCard.classList.add('hidden');
    appDashboard.classList.remove('hidden');
    userBadge.textContent = `${currentUser} (${currentRole})`;

    if (currentRole === 'admin') {
        btnAdminUsers.classList.remove('hidden');
    } else {
        btnAdminUsers.classList.add('hidden');
        adminPanel.classList.add('hidden');
    }

    cargarClima();
    cargarTareas();
}

function mostrarAuth() {
    authCard.classList.remove('hidden');
    appDashboard.classList.add('hidden');
}

// Consultar Usuarios (Solo Admin)
btnAdminUsers.addEventListener('click', async () => {
    if (!adminPanel.classList.contains('hidden')) {
        adminPanel.classList.add('hidden');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/usuarios`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No autorizado');

        usersList.innerHTML = data
            .map(u => `<li><strong>${u.username}</strong> — Rol: <em>${u.role}</em></li>`)
            .join('');
        adminPanel.classList.remove('hidden');
    } catch (err) {
        alert(err.message);
    }
});

// Cargar Datos de API Externa (Clima)
async function cargarClima() {
    const ciudad = citySelect.value;
    weatherInfo.textContent = 'Consultando API externa...';

    try {
        const res = await fetch(`${API_URL}/externa/clima?ciudad=${encodeURIComponent(ciudad)}`);
        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.error || 'Error en API externa');
        }

        weatherInfo.innerHTML = `
            <strong>${data.ciudad}</strong> (${data.fuente}) — 
            Temp: <strong>${data.temperaturaC}°C</strong> | 
            Humedad: <strong>${data.humedadRelativa}%</strong> | 
            Viento: <strong>${data.vientoKmh} km/h</strong>
        `;
    } catch (err) {
        weatherInfo.innerHTML = `<span class="error-msg">${err.message}</span>`;
    }
}

citySelect.addEventListener('change', cargarClima);

// Cargar Lista de Tareas con Filtros
async function cargarTareas() {
    try {
        const params = new URLSearchParams();
        if (filterSearch.value.trim()) params.append('busqueda', filterSearch.value.trim());
        if (filterStatus.value !== '') params.append('completada', filterStatus.value);

        const query = params.toString() ? `?${params.toString()}` : '';
        const res = await fetch(`${API_URL}/tareas${query}`);
        const tareas = await res.json();

        taskList.innerHTML = '';

        if (tareas.length === 0) {
            taskList.innerHTML = '<li class="task-item"><p>No hay tareas que coincidan con el filtro.</p></li>';
            return;
        }

        tareas.forEach(tarea => {
            const puedeEditar = currentRole === 'admin' || tarea.autorUsername === currentUser;
            const li = document.createElement('li');
            li.className = `task-item ${tarea.completada ? 'completed' : ''}`;
            li.innerHTML = `
                <div>
                    <h4>${tarea.titulo}</h4>
                    <p>${tarea.descripcion || 'Sin descripción'}</p>
                    <small>Creada por: <strong>${tarea.autorUsername}</strong></small>
                </div>
                <div class="task-actions">
                    ${
                        puedeEditar
                            ? `<button onclick="toggleTarea('${tarea._id}', ${!tarea.completada})" class="btn btn-sm btn-primary">
                                   ${tarea.completada ? 'Desmarcar' : 'Completar'}
                               </button>
                               <button onclick="eliminarTarea('${tarea._id}')" class="btn btn-sm btn-danger">Eliminar</button>`
                            : `<small>Solo lectura</small>`
                    }
                </div>
            `;
            taskList.appendChild(li);
        });
    } catch (err) {
        console.error('Error al cargar tareas:', err);
    }
}

filterSearch.addEventListener('input', cargarTareas);
filterStatus.addEventListener('change', cargarTareas);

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

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al guardar tarea');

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

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al actualizar');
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

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al eliminar');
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